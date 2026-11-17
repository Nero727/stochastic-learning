/* Stochastische Prozesse, Level 4: Markov-Ketten – Übergänge. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'prozesse';

  // ---------- Small linear algebra (distributions are row vectors, one step is p -> pP) ----------

  // Removes floating-point noise such as 0.30000000000000004.
  const clean = (x) => Math.round(x * 1e9) / 1e9;
  const dot = (a, b) => clean(a.reduce((s, x, i) => s + x * b[i], 0));
  const col = (M, j) => M.map((r) => r[j]);
  const sum = (xs) => clean(xs.reduce((a, b) => a + b, 0));
  const vecMat = (p, M) => M[0].map((_, j) => dot(p, col(M, j)));
  const matMul = (A, B) => A.map((row) => B[0].map((_, j) => dot(row, col(B, j))));
  function iterate(p, M, n) {
    let q = p;
    for (let k = 0; k < n; k += 1) q = vecMat(q, M);
    return q;
  }
  // Probabilities of the two-step paths i -> k -> j, one per intermediate state k.
  const viaPaths = (M, i, j) => M.map((_, k) => clean(M[i][k] * M[k][j]));
  // One random step of a chain with transition matrix M from state s.
  function nextState(M, s, rng) {
    const u = rng.uniform();
    let acc = 0;
    for (let j = 0; j < M.length; j += 1) {
      acc += M[s][j];
      if (u < acc) return j;
    }
    return M.length - 1;
  }
  // Transition counts C[i][j] = number of times state i is directly followed by state j.
  function transCounts(seq, n) {
    const C = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let t = 1; t < seq.length; t += 1) C[seq[t - 1]][seq[t]] += 1;
    return C;
  }

  // ---------- Notation ----------

  // German separates vector entries with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const cell = (x, d) => (typeof x === 'string' ? x : tex(x, d));
  const vec = (v, d) => '(' + v.map((x) => cell(x, d)).join(SEP) + ')';
  const mat = (M, d) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => cell(x, d)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  // "a1 · b1 + a2 · b2 + …" in TeX.
  const dotTex = (a, b, d) => a.map((x, i) => tex(x, d) + T` \cdot ` + tex(b[i], d)).join(' + ');
  const plusTex = (xs, d) => xs.map((x) => tex(x, d)).join(' + ');
  const txt = (s) => T`\text{${s}}`;
  // "=" for results with at most four decimals, otherwise "≈" (TeX).
  const approx = (x) => (Math.abs(x * 1e4 - Math.round(x * 1e4)) < 1e-6 ? '=' : T`\approx`);
  const SUB = ['₁', '₂', '₃'];

  // Diagnosed mistakes are only useful if they differ clearly from the answer and from each other.
  function distinct(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 0.015 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  /*
   * Matrix as a table with state labels: rows = now (from), columns = next step (to).
   * o: { hl: [[i, j], …], hlRow, hlCol, digits }
   */
  function matTable(M, labels, o) {
    const opt = o || {};
    const d = opt.digits === undefined ? 2 : opt.digits;
    const isHl = (i, j) => opt.hlRow === i || opt.hlCol === j || (opt.hl || []).some(([a, b]) => a === i && b === j);
    const head = '<tr><th class="tw-total">' + L('von ↓<br>nach →', 'from ↓<br>to →') + '</th>' + labels.map((l) => '<th>' + l + '</th>').join('') + '</tr>';
    const body = M.map((row, i) => '<tr><th>' + labels[i] + '</th>' +
      row.map((x, j) => '<td' + (isHl(i, j) ? ' class="is-hl"' : '') + '>' + num(x, d) + '</td>').join('') + '</tr>').join('');
    return '<div class="table-scroll"><table class="two-way"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }
  const tableWidget = (M, labels, o) => (el) => el.appendChild(h('div', { html: matTable(M, labels, o) }));

  // ---------- Models ----------

  const CALM = L('ruhig', 'calm');
  const HECTIC = L('hektisch', 'hectic');
  const MARKET = [CALM, HECTIC];
  const MARKET_LETTERS = [L('R', 'C'), 'H'];
  // The calm/hectic market of Werkzeuge 7, one step = one minute.
  const MP = [[0.9, 0.1], [0.4, 0.6]];

  const FLAT = L('flach', 'flat');
  const INV_STATES = ['short', FLAT, 'long'];
  const INV_LETTERS = ['S', 'F', 'L'];
  // A market maker's inventory, at most one lot short or long; one step = one minute.
  const INV = [[0.6, 0.4, 0], [0.25, 0.5, 0.25], [0, 0.4, 0.6]];
  const INV2 = matMul(INV, INV);
  const INV3 = matMul(INV2, INV);

  const THIN = L('dünn', 'thin');
  const NORMAL = 'normal';
  const DEEP = L('tief', 'deep');
  const BOOK_STATES = [THIN, NORMAL, DEEP];
  // The order book of Werkzeuge 7: thin / normal / deep, one step = one minute.
  const BOOK = [[0.5, 0.4, 0.1], [0.2, 0.6, 0.2], [0.1, 0.3, 0.6]];
  const BOOK2 = matMul(BOOK, BOOK);
  const SPREAD = [3, 2, 1];
  const TICKS = L('Ticks', 'ticks');
  const MINUTES = L('Minuten', 'minutes');

  const BUY = L('Kauf', 'buy');
  const SELL = L('Verkauf', 'sell');
  const TRADE_STATES = [BUY, SELL];
  const TRADE_LETTERS = [L('K', 'B'), L('V', 'S')];
  const KB = TRADE_LETTERS[0];
  const SPREAD_STATES = [L('1 Tick', '1 tick'), L('2 Ticks', '2 ticks'), L('3 Ticks', '3 ticks')];

  // ---------- State diagrams (SVG) ----------

  const NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, attrs[k]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Node centres and loop directions (radians; the SVG y axis points down).
  // 'row' suits chains that only move between neighbours (no arrows between the outer states).
  const LAYOUTS = {
    two: { w: 320, h: 150, r: 32, nodes: [[100, 76], [220, 76]], loops: [Math.PI, 0] },
    row: { w: 320, h: 158, r: 28, nodes: [[52, 98], [160, 98], [268, 98]], loops: [-Math.PI / 2, -Math.PI / 2, -Math.PI / 2] },
    tri: { w: 320, h: 262, r: 30, nodes: [[70, 192], [160, 86], [250, 192]], loops: [0.75 * Math.PI, -Math.PI / 2, 0.25 * Math.PI], innerT: 0.25 }
  };
  const ARC_OFFSET = 28;
  const LABEL_STYLE = 'font-size:13px;font-weight:600;fill:var(--text);paint-order:stroke;stroke:var(--surface);stroke-width:4px;stroke-linejoin:round';
  const STATE_COLORS = ['var(--c-emp-color)', 'var(--c-theory-color)', 'var(--c-alt-color)'];

  const unit = (v) => {
    const len = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / len, v[1] / len];
  };
  const fmtPt = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
  function headPath(tip, dir) {
    const size = 9;
    const half = 4.5;
    const bx = tip[0] - dir[0] * size;
    const by = tip[1] - dir[1] * size;
    return 'M' + fmtPt(tip) + 'L' + fmtPt([bx - dir[1] * half, by + dir[0] * half]) + 'L' + fmtPt([bx + dir[1] * half, by - dir[0] * half]) + 'Z';
  }

  // Curved arrow between two circles; i -> j and j -> i bend to opposite sides.
  // The label sits beside the middle of the curve; arcs bending towards the centre of the
  // diagram get their label nearer the start (parameter innerT) so the inner labels do not collide.
  function arcGeo(c1, c2, r, centre, innerT) {
    const n = unit([c2[1] - c1[1], c1[0] - c2[0]]);
    const inward = (centre[0] - (c1[0] + c2[0]) / 2) * n[0] + (centre[1] - (c1[1] + c2[1]) / 2) * n[1] > 1;
    const t = inward && innerT ? innerT : 0.5;
    const ctrl = [(c1[0] + c2[0]) / 2 + n[0] * ARC_OFFSET, (c1[1] + c2[1]) / 2 + n[1] * ARC_OFFSET];
    const u1 = unit([ctrl[0] - c1[0], ctrl[1] - c1[1]]);
    const u2 = unit([ctrl[0] - c2[0], ctrl[1] - c2[1]]);
    const start = [c1[0] + u1[0] * (r + 2), c1[1] + u1[1] * (r + 2)];
    const tip = [c2[0] + u2[0] * (r + 2), c2[1] + u2[1] * (r + 2)];
    const dir = unit([tip[0] - ctrl[0], tip[1] - ctrl[1]]);
    const end = [tip[0] - dir[0] * 6, tip[1] - dir[1] * 6];
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    const c = t * t;
    const mid = [a * start[0] + b * ctrl[0] + c * end[0], a * start[1] + b * ctrl[1] + c * end[1]];
    return {
      d: 'M' + fmtPt(start) + 'Q' + fmtPt(ctrl) + ' ' + fmtPt(end),
      head: headPath(tip, dir),
      label: [mid[0] + n[0] * 12, mid[1] + n[1] * 12]
    };
  }

  // Self-loop on the outside of a circle in direction th.
  function loopGeo(c, r, th) {
    const A = 0.42;
    const B = 0.72;
    const LEN = 34;
    const at = (ang, d) => [c[0] + d * Math.cos(ang), c[1] + d * Math.sin(ang)];
    const start = at(th - A, r + 1);
    const tip = at(th + A, r + 2);
    const c1 = at(th - B, r + LEN);
    const c2 = at(th + B, r + LEN);
    const dir = unit([tip[0] - c2[0], tip[1] - c2[1]]);
    const end = [tip[0] - dir[0] * 6, tip[1] - dir[1] * 6];
    return {
      d: 'M' + fmtPt(start) + 'C' + fmtPt(c1) + ' ' + fmtPt(c2) + ' ' + fmtPt(end),
      head: headPath(tip, dir),
      label: at(th, 0.25 * r + 0.75 * (r + LEN) * Math.cos(B) + 14)
    };
  }

  /*
   * Circles for states, arrows for positive transition probabilities (thicker = more likely).
   * o: { layout: 'two' | 'row' | 'tri', hide: [i, j] (label shown as ?) }
   * Returns { mark(current, from) } to highlight the current state and the arrow just taken.
   */
  function stateDiagram(el, M, labels, o) {
    const opt = o || {};
    const lay = LAYOUTS[opt.layout || (M.length === 2 ? 'two' : 'tri')];
    const svg = svgEl('svg', {
      viewBox: '0 0 ' + lay.w + ' ' + lay.h,
      role: 'img',
      'aria-label': L('Zustandsdiagramm', 'State diagram'),
      style: 'width:100%;max-width:' + Math.round(lay.w * 1.25) + 'px;height:auto;display:block;margin:4px auto'
    });
    const gArrows = svgEl('g');
    const gNodes = svgEl('g');
    const gLabels = svgEl('g');
    svg.append(gArrows, gNodes, gLabels);
    const arrows = {};
    const centre = [0, 1].map((d) => lay.nodes.reduce((acc, nd) => acc + nd[d], 0) / lay.nodes.length);
    M.forEach((row, i) => row.forEach((p, j) => {
      const hidden = !!opt.hide && opt.hide[0] === i && opt.hide[1] === j;
      if (!(p > 0) && !hidden) return;
      const geo = i === j ? loopGeo(lay.nodes[i], lay.r, lay.loops[i]) : arcGeo(lay.nodes[i], lay.nodes[j], lay.r, centre, lay.innerT);
      const a = {
        path: svgEl('path', { d: geo.d }),
        head: svgEl('path', { d: geo.head }),
        label: svgEl('text', { x: geo.label[0].toFixed(1), y: geo.label[1].toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, hidden ? '?' : num(p, 2)),
        w: hidden ? 2 : 1.2 + 3 * p,
        hidden
      };
      gArrows.append(a.path, a.head);
      gLabels.appendChild(a.label);
      arrows[i + '-' + j] = a;
    }));
    const nodes = labels.map((label, i) => {
      const [x, y] = lay.nodes[i];
      const size = label.length <= 5 ? 14 : label.length <= 7 ? 12.5 : 11;
      const circle = svgEl('circle', { cx: x, cy: y, r: lay.r });
      gNodes.append(circle, svgEl('text', {
        x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        style: 'font-size:' + size + 'px;font-weight:700;fill:var(--text)'
      }, label));
      return circle;
    });
    let current = null;
    let lit = null;
    function paint() {
      Object.keys(arrows).forEach((key) => {
        const a = arrows[key];
        const on = key === lit;
        const color = on || a.hidden ? 'var(--accent)' : 'var(--muted)';
        const fade = lit && !on ? ';opacity:0.5' : '';
        a.path.setAttribute('style', 'fill:none;stroke:' + color + ';stroke-width:' + (a.w + (on ? 1.6 : 0)).toFixed(2) + ';stroke-linecap:round' + fade);
        a.head.setAttribute('style', 'fill:' + color + fade);
        a.label.setAttribute('style', LABEL_STYLE + (on || a.hidden ? ';fill:var(--accent);font-weight:800;font-size:15px' : ''));
      });
      nodes.forEach((c, i) => {
        const on = i === current;
        c.setAttribute('style', on ? 'fill:var(--accent-soft);stroke:var(--accent);stroke-width:3.5' : 'fill:var(--surface-2);stroke:var(--muted);stroke-width:1.6');
      });
    }
    paint();
    el.appendChild(h('div', { class: 'state-diagram' }, svg));
    return {
      mark(cur, from) {
        current = cur;
        lit = from === null || from === undefined ? null : from + '-' + cur;
        paint();
      }
    };
  }
  const diagramWidget = (M, labels, o) => (el) => stateDiagram(el, M, labels, o);

  // Coloured letter chips for a sequence of states.
  function chip(letter, k, small) {
    const c = STATE_COLORS[k];
    const s = small ? 20 : 24;
    return h('span', {
      style: 'display:inline-grid;place-items:center;min-width:' + s + 'px;height:' + s + 'px;padding:0 2px;border-radius:6px;font-size:0.78rem;font-weight:700;color:var(--text);' +
        'border:1.5px solid ' + c + ';background:color-mix(in srgb, ' + c + ' 22%, var(--surface))'
    }, letter);
  }
  const chipRow = (seq, letters, small) => h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;margin:8px 0' }, seq.map((k) => chip(letters[k], k, small)));
  const letterLegend = (letters, labels) => h('p', { class: 'muted small', style: 'margin:2px 0' }, letters.map((l, k) => l + ' = ' + labels[k]).join('; '));

  // ---------- Interactive widgets ----------

  // A chain hopping between the states of its diagram; "play" runs ten animated steps.
  function chainHopper(el, api, o) {
    const GOAL = o.goal || 30;
    const PLAY = 10;
    const SHOW = 30;
    const M = o.M;
    const path = [o.start || 0];
    let shown = 0;
    let timer = null;
    const diagram = stateDiagram(el, M, o.labels, { layout: o.layout });
    const strip = h('div', { style: 'display:flex;flex-wrap:wrap;gap:3px;min-height:26px;margin:8px 0' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('▶ 10 Minuten abspielen', '▶ Play 10 minutes'), () => run(PLAY), 'btn-primary'),
        SL.ui.button(L('1 Minute', '1 minute'), () => run(1))),
      strip, letterLegend(o.letters, o.labels), stats, goal);

    function run(m) {
      for (let k = 0; k < m; k += 1) path.push(nextState(M, path[path.length - 1], api.rng));
      if (path.length - 1 >= GOAL) api.done();
      // After rapid clicks, only the last ten steps are animated.
      if (path.length - 1 - shown > PLAY) shown = path.length - 1 - PLAY;
      if (timer) clearTimeout(timer);
      tick();
    }
    function tick() {
      timer = null;
      if (shown >= path.length - 1) return;
      shown += 1;
      render();
      timer = setTimeout(tick, 280);
    }
    function render() {
      diagram.mark(path[shown], shown > 0 ? path[shown - 1] : null);
      const seen = path.slice(0, shown + 1);
      clear(strip);
      seen.slice(-SHOW).forEach((k) => strip.appendChild(chip(o.letters[k], k)));
      let switches = 0;
      for (let t = 1; t < seen.length; t += 1) if (seen[t] !== seen[t - 1]) switches += 1;
      const counts = o.labels.map((_, k) => seen.filter((x) => x === k).length);
      stats.textContent = L('Minute ', 'Minute ') + shown + '; ' + o.labels.map((l, k) => l + ': ' + counts[k]).join('; ') + '; ' + L('Wechsel: ', 'switches: ') + switches;
      const left = GOAL - (path.length - 1);
      goal.textContent = left <= 0
        ? L('Ziel erreicht – spiel ruhig weiter.', 'Goal reached – feel free to keep playing.')
        : L('Noch ' + left + ' Minuten bis zum Ziel von ' + GOAL + '.', left + ' more minutes to reach the goal of ' + GOAL + '.');
    }
    render();
  }

  // Two sliders set how sticky buys and sells are; 40 trades are generated with fixed random numbers.
  function stickyExplorer(el, api) {
    const N = 40;
    const us = Array.from({ length: N }, () => api.rng.uniform());
    let a = 0.75;
    let b = 0.6;
    const diagBox = h('div');
    const tableBox = h('div');
    const strip = h('div');
    const stats = h('p', { class: 'sim-stats' });
    const s1 = SL.ui.slider({ label: L('P(Kauf → Kauf)', 'P(buy → buy)'), min: 0.05, max: 0.95, step: 0.05, value: a, format: (v) => num(v, 2), onInput: (v) => { a = v; draw(); } });
    const s2 = SL.ui.slider({ label: L('P(Verkauf → Verkauf)', 'P(sell → sell)'), min: 0.05, max: 0.95, step: 0.05, value: b, format: (v) => num(v, 2), onInput: (v) => { b = v; draw(); } });
    el.append(h('div', { class: 'controls' }, s1.el, s2.el), diagBox, tableBox, strip, letterLegend(TRADE_LETTERS, TRADE_STATES), stats);
    function draw() {
      const M = [[a, clean(1 - a)], [clean(1 - b), b]];
      clear(diagBox);
      stateDiagram(diagBox, M, TRADE_STATES);
      clear(tableBox);
      tableBox.appendChild(h('div', { html: matTable(M, TRADE_STATES) }));
      const seq = [0];
      for (let t = 1; t < N; t += 1) {
        const s = seq[t - 1];
        seq.push(us[t] < (s === 0 ? a : b) ? s : 1 - s);
      }
      clear(strip);
      strip.appendChild(chipRow(seq, TRADE_LETTERS, true));
      let runs = 1;
      for (let t = 1; t < N; t += 1) if (seq[t] !== seq[t - 1]) runs += 1;
      stats.textContent = N + L(' Trades; ', ' trades; ') + runs + L(' Serien; mittlere Serienlänge ', ' runs; mean run length ') + num(N / runs, 1);
    }
    draw();
  }

  // All two-step paths from a start state to a target state of the inventory chain.
  function pathExplorer(el) {
    let from = 0;
    let to = 1;
    const fig = h('div');
    const out = h('div', { class: 'sim-stats' });
    const options = INV_STATES.map((l, i) => ({ value: i, label: l }));
    const a = SL.ui.segmented({ label: L('Start (jetzt)', 'Start (now)'), options, value: from, onChange: (v) => { from = v; draw(); } });
    const b = SL.ui.segmented({ label: L('Ziel (in zwei Minuten)', 'Target (in two minutes)'), options, value: to, onChange: (v) => { to = v; draw(); } });
    el.append(h('div', { class: 'controls' }, a.el, b.el), fig, out);

    function draw() {
      const R = 22;
      const S = [36, 100];
      const E = [284, 100];
      const mids = [[160, 30], [160, 100], [160, 170]];
      const svg = svgEl('svg', { viewBox: '0 0 320 200', role: 'img', 'aria-label': L('Wege über einen Zwischenzustand', 'Paths via an intermediate state'), style: 'width:100%;max-width:400px;height:auto;display:block;margin:4px auto' });
      const gE = svgEl('g');
      const gN = svgEl('g');
      const gL = svgEl('g');
      svg.append(gE, gN, gL);
      const paths = viaPaths(INV, from, to);
      mids.forEach((m, k) => {
        const live = paths[k] > 0;
        [[S, m, INV[from][k]], [m, E, INV[k][to]]].forEach(([u, v, p]) => {
          const d = unit([v[0] - u[0], v[1] - u[1]]);
          const p1 = [u[0] + d[0] * (R + 2), u[1] + d[1] * (R + 2)];
          const tip = [v[0] - d[0] * (R + 2), v[1] - d[1] * (R + 2)];
          const p2 = [tip[0] - d[0] * 6, tip[1] - d[1] * 6];
          const color = live ? STATE_COLORS[k] : 'var(--muted)';
          const style = p > 0
            ? 'fill:none;stroke:' + color + ';stroke-width:' + (live ? 1.5 + 3 * p : 1.4).toFixed(2) + (live ? '' : ';opacity:0.55')
            : 'fill:none;stroke:var(--muted);stroke-width:1.2;stroke-dasharray:4 4;opacity:0.6';
          gE.appendChild(svgEl('path', { d: 'M' + fmtPt(p1) + 'L' + fmtPt(p2), style }));
          if (p > 0) gE.appendChild(svgEl('path', { d: headPath(tip, d), style: 'fill:' + color + (live ? '' : ';opacity:0.55') }));
          // Label above the edge.
          const nrm = d[0] >= 0 ? [d[1], -d[0]] : [-d[1], d[0]];
          const mid = [(p1[0] + tip[0]) / 2 + nrm[0] * 10, (p1[1] + tip[1]) / 2 + nrm[1] * 10];
          gL.appendChild(svgEl('text', { x: mid[0].toFixed(1), y: mid[1].toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', style: LABEL_STYLE + (p > 0 ? '' : ';fill:var(--muted)') }, num(p, 2)));
        });
      });
      const node = (c, label, k) => {
        gN.append(
          svgEl('circle', { cx: c[0], cy: c[1], r: R, style: k === undefined ? 'fill:var(--accent-soft);stroke:var(--accent);stroke-width:2.5' : 'fill:var(--surface-2);stroke:' + (paths[k] > 0 ? STATE_COLORS[k] : 'var(--muted)') + ';stroke-width:2' }),
          svgEl('text', { x: c[0], y: c[1], 'text-anchor': 'middle', 'dominant-baseline': 'central', style: 'font-size:11.5px;font-weight:700;fill:var(--text)' }, label));
      };
      node(S, INV_STATES[from]);
      node(E, INV_STATES[to]);
      mids.forEach((m, k) => node(m, INV_STATES[k], k));
      clear(fig);
      fig.appendChild(svg);
      clear(out);
      mids.forEach((_, k) => {
        out.appendChild(h('div', { style: 'display:flex;align-items:center;gap:6px;margin:2px 0' + (paths[k] > 0 ? '' : ';opacity:0.6') },
          chip(INV_LETTERS[k], k, true),
          INV_STATES[from] + ' → ' + INV_STATES[k] + ' → ' + INV_STATES[to] + ': ' + num(INV[from][k], 2) + ' · ' + num(INV[k][to], 2) + ' = ' + num(paths[k], 3)));
      });
      out.appendChild(h('div', { style: 'margin-top:6px;font-weight:700;color:var(--text)' },
        L('Summe: ', 'Sum: ') + num(sum(paths), 3) + ' = (P²)' + SUB[from] + SUB[to]));
    }
    draw();
  }

  // 1000 simulated market makers step by step; bars: p0 P^n (calculated), dots: simulated shares.
  function populationSim(el, api) {
    const N = 1000;
    const MAXN = 10;
    const GOAL = 6;
    const STARTS = { flat: [0, 1, 0], short: [1, 0, 0], mixed: [0.5, 0.5, 0] };
    let startKey = 'flat';
    let show = 2;
    let steps = 0;
    let states = [];
    let n = 0;
    let sim = [];
    let theory = [];
    const chartBox = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const startCtl = SL.ui.segmented({
      label: L('Start', 'Start'),
      options: [
        { value: 'flat', label: L('alle flach', 'all flat') },
        { value: 'short', label: L('alle short', 'all short') },
        { value: 'mixed', label: L('halb short, halb flach', 'half short, half flat') }
      ],
      value: startKey,
      onChange: (v) => { startKey = v; reset(); }
    });
    const showCtl = SL.ui.segmented({ label: L('Angezeigter Zustand', 'State shown'), options: INV_STATES.map((l, i) => ({ value: i, label: l })), value: show, onChange: (v) => { show = v; draw(); } });
    el.append(startCtl.el, showCtl.el,
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('Eine Minute weiter', 'One minute on'), step, 'btn-primary'),
        SL.ui.button(L('Neu starten', 'Start again'), () => reset())),
      chartBox,
      SL.ui.legend([{ cls: 'c-theory', label: L('berechnet: p₀Pⁿ', 'calculated: p₀Pⁿ') }, { cls: 'c-emp', label: L('simuliert: Anteil von 1000', 'simulated: share of 1000') }]),
      readout, tableBox, goal);

    function shares() {
      const c = [0, 0, 0];
      states.forEach((s) => { c[s] += 1; });
      return c.map((x) => x / N);
    }
    function reset() {
      states = Array.from({ length: N }, (_, i) => (startKey === 'short' ? 0 : startKey === 'flat' ? 1 : i < N / 2 ? 0 : 1));
      n = 0;
      sim = [shares()];
      theory = [];
      let p = STARTS[startKey];
      for (let k = 0; k <= MAXN; k += 1) {
        theory.push(p);
        p = vecMat(p, INV);
      }
      draw();
    }
    function step() {
      if (n >= MAXN) {
        goal.textContent = L('Ende des Bildes – starte neu oder wähle einen anderen Start.', 'End of the picture – start again or choose another start.');
        return;
      }
      states = states.map((s) => nextState(INV, s, api.rng));
      n += 1;
      steps += 1;
      sim.push(shares());
      draw();
      if (steps >= GOAL) api.done();
    }
    function draw() {
      clear(chartBox);
      const c = SL.Chart(chartBox, {
        x: [-0.6, MAXN + 0.6], y: [0, 1], height: 200, xTicks: [0, 2, 4, 6, 8, 10],
        xLabel: L('Minute n', 'minute n'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => pct(v, 0)
      });
      c.bars(theory.map((p, k) => ({ x: k, y: p[show] })), { cls: 'c-theory', width: 0.6 });
      c.dots(sim.map((s, k) => [k, s[show]]), { cls: 'c-emp', r: 4.5 });
      readout.textContent = L('Minute ', 'Minute ') + n + '; ' + INV_STATES[show] + ': ' + L('simuliert ', 'simulated ') + pct(sim[n][show], 1) + ', ' + L('berechnet ', 'calculated ') + pct(theory[n][show], 1);
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(['n = ' + n, L('simuliert', 'simulated'), L('berechnet', 'calculated')],
        INV_STATES.map((l, k) => [l, pct(sim[n][k], 1), pct(theory[n][k], 1)])));
      const left = GOAL - steps;
      if (n < MAXN || left > 0) {
        goal.textContent = left <= 0
          ? L('Gut. Probier auch die anderen Starts und Zustände aus.', 'Good. Try the other starts and states as well.')
          : L('Klicke noch ' + left + '-mal auf „Eine Minute weiter“.', 'Click “One minute on” ' + left + ' more ' + (left === 1 ? 'time.' : 'times.'));
      }
    }
    reset();
  }

  // The order book over many minutes: phases, their number and their mean length per state.
  function bookPhases(el, api) {
    const GOAL = 500;
    const WINDOW = 60;
    let state = 0;
    let minutes = 0;
    const path = [0];
    const time = [1, 0, 0];
    const phases = [1, 0, 0];
    const chartEl = h('div', { class: 'chart-wrap' });
    const tableEl = h('div', { class: 'table-scroll' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('100 Minuten', '100 minutes'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1 Minute', '1 minute'), () => run(1))),
      chartEl, stats, tableEl, goal);

    function run(m) {
      for (let k = 0; k < m; k += 1) {
        const t = nextState(BOOK, state, api.rng);
        if (t !== state) phases[t] += 1;
        time[t] += 1;
        state = t;
        path.push(t);
      }
      minutes += m;
      if (path.length > WINDOW + 1) path.splice(0, path.length - WINDOW - 1);
      draw();
      if (minutes >= GOAL) api.done();
    }
    function draw() {
      clear(chartEl);
      const c = SL.Chart(chartEl, {
        x: [0, WINDOW], y: [0.5, 3.5], height: 150, xTicks: [], yTicks: [1, 2, 3],
        yFormat: (v) => BOOK_STATES[v - 1] || '', xLabel: L('die letzten 60 Minuten', 'the last 60 minutes'), margin: { left: 58 }
      });
      const pts = path.map((s, k) => [k, s + 1]);
      c.step(pts, { cls: 'c-emp' });
      c.dots(pts.slice(-1), { cls: 'c-theory', r: 4.5 });
      stats.textContent = L('Simulierte Minuten: ', 'Simulated minutes: ') + minutes;
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable(
        [L('Zustand', 'state'), MINUTES, L('Phasen', 'phases'), L('Ø Phase', 'mean phase')],
        BOOK_STATES.map((s, k) => [s, String(time[k]), String(phases[k]), phases[k] ? num(time[k] / phases[k], 2) : '–'])));
      goal.textContent = minutes >= GOAL
        ? L('Ziel erreicht. Mehr Minuten machen die Mittelwerte genauer.', 'Goal reached. More minutes make the averages more accurate.')
        : L('Simuliere mindestens 500 Minuten.', 'Simulate at least 500 minutes.');
    }
    draw();
  }

  // ---------- Lesson 1: states and transitions ----------

  const MARKET_DIAGRAM = diagramWidget(MP, MARKET);
  const INV_DIAGRAM = diagramWidget(INV, INV_STATES, { layout: 'row' });
  const PATH_RRH = clean(MP[0][0] * MP[0][1]);
  const PATH_FLLF = clean(INV[1][2] * INV[2][2] * INV[2][1]);

  SL.registerCardLesson({
    id: 'sp4-zustaende',
    area: AREA,
    level: 4,
    order: 1,
    title: L('Zustände und Übergänge', 'States and transitions'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Bei einem Brettspiel stehen zwei Figuren auf Feld 23. Die rote kam mit einer langen Leiter in einem einzigen Zug dorthin, die blaue ist Feld für Feld gelaufen. Jetzt würfeln beide noch einmal.</p><p>Welche Figur hat die bessere Chance, mit dem nächsten Wurf genau Feld 29 zu erreichen?</p>',
          '<p>In a board game, two pieces stand on square 23. The red one got there in a single move via a long ladder; the blue one walked square by square. Now both roll the die again.</p><p>Which piece has the better chance of landing exactly on square 29 with its next roll?</p>'),
        options: [
          { value: 'red', label: L('Die rote – sie hat Schwung', 'The red one – it has momentum'), why: L('Ein Würfel kennt keinen Schwung. Für den nächsten Wurf zählt nur, wo die Figur jetzt steht.', 'A die knows nothing about momentum. For the next roll, only the square the piece is on matters.') },
          { value: 'blue', label: L('Die blaue – sie ist eingespielt', 'The blue one – it is in the flow'), why: L('Wie die Figur auf Feld 23 kam, ändert weder den Würfel noch das Spielbrett.', 'How the piece got to square 23 changes neither the die nor the board.') },
          { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Genau: dasselbe Feld, derselbe Würfel.', 'Exactly: same square, same die.') }
        ],
        explain: L('<p>Beide brauchen eine 6: Die Chance ist für beide ⅙. Der Weg nach Feld 23 spielt keine Rolle – das Feld allein enthält alles, was für den nächsten Zug zählt. Um genau diese Idee geht es in dieser Lektion.</p>',
          '<p>Both need a 6: the chance is ⅙ for both. The way to square 23 does not matter – the square alone holds everything that counts for the next move. This lesson is about exactly that idea.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Markt wird jede Minute als <strong>ruhig</strong> oder <strong>hektisch</strong> eingestuft. Das Bild zeigt ein Modell dafür: Die Kreise sind die <strong>Zustände</strong>, die Pfeile die möglichen <strong>Übergänge</strong> zur nächsten Minute, jeweils mit ihrer Wahrscheinlichkeit.</p><p>Der Markt ist jetzt ruhig. Wie wahrscheinlich ist er in der nächsten Minute hektisch?</p>',
          '<p>A market is classified as <strong>calm</strong> or <strong>hectic</strong> every minute. The picture shows a model for it: the circles are the <strong>states</strong>, the arrows the possible <strong>transitions</strong> to the next minute, each with its probability.</p><p>The market is calm now. How likely is it to be hectic in the next minute?</p>'),
        widget: MARKET_DIAGRAM,
        options: [
          { value: 'ch', label: num(MP[0][1]) },
          { value: 'cc', label: num(MP[0][0]), why: L('Das ist die Schleife an „ruhig“: Der Markt bleibt ruhig.', 'That is the loop at “calm”: the market stays calm.') },
          { value: 'hc', label: num(MP[1][0]), why: L('Dieser Pfeil führt von hektisch nach ruhig – die Richtung zählt.', 'That arrow goes from hectic to calm – the direction matters.') }
        ],
        answer: 'ch',
        layout: 'grid',
        explain: L(T`<p>Der Pfeil von „ruhig“ nach „hektisch“ trägt \(${tex(MP[0][1])}\). Eine <strong>Schleife</strong> führt zum selben Zustand zurück: Ruhig bleibt mit \(${tex(MP[0][0])}\) ruhig. Die Zahlen kennst du aus Werkzeuge 7 – dort standen sie in der Matrix \(P\), hier als Bild.</p>`,
          T`<p>The arrow from “calm” to “hectic” carries \(${tex(MP[0][1])}\). A <strong>loop</strong> leads back to the same state: calm stays calm with \(${tex(MP[0][0])}\). You know these numbers from Werkzeuge 7 – there they sat in the matrix \(P\), here as a picture.</p>`)
      },
      {
        type: 'number',
        body: L('<p>In dieser Kopie des Diagramms fehlt eine Zahl. Welche Wahrscheinlichkeit gehört an das Fragezeichen?</p>',
          '<p>One number is missing from this copy of the diagram. Which probability belongs where the question mark is?</p>'),
        widget: diagramWidget(MP, MARKET, { hide: [1, 1] }),
        answer: MP[1][1],
        hint: L('Von „hektisch“ aus geht es in der nächsten Minute sicher irgendwohin.', 'From “hectic” the market certainly goes somewhere in the next minute.'),
        mistakes: [
          { value: clean(1 - MP[0][1]), message: L('Du hast die Pfeile ergänzt, die <em>nach</em> „hektisch“ führen. Zu 1 ergänzen sich die Pfeile, die von „hektisch“ <em>wegführen</em>.', 'You completed the arrows that lead <em>into</em> “hectic”. It is the arrows leading <em>away</em> from “hectic” that add up to 1.') },
          { value: MP[1][0], message: L('Diese Zahl steht schon am Pfeil nach „ruhig“. Was fehlt noch bis 1?', 'That number is already on the arrow to “calm”. What is still missing up to 1?') }
        ],
        scaffold: {
          body: L('<p>Welche Pfeile führen von „hektisch“ weg?</p>', '<p>Which arrows lead away from “hectic”?</p>'),
          options: [
            { value: 'out', label: L(T`Der Pfeil nach „ruhig“ (\(${tex(MP[1][0])}\)) und die Schleife (?)`, T`The arrow to “calm” (\(${tex(MP[1][0])}\)) and the loop (?)`) },
            { value: 'in', label: L(T`Der Pfeil von „ruhig“ (\(${tex(MP[0][1])}\)) und die Schleife (?)`, T`The arrow from “calm” (\(${tex(MP[0][1])}\)) and the loop (?)`), why: L('Der Pfeil mit 0,1 kommt von „ruhig“ – er führt nach „hektisch“ hinein.', 'The arrow with 0.1 comes from “calm” – it leads into “hectic”.') }
          ],
          answer: 'out',
          explain: L('Diese beiden müssen zusammen 1 ergeben.', 'These two must add up to 1.')
        },
        explain: L(T`<p>\(1 - ${tex(MP[1][0])} = ${tex(MP[1][1])}\). Die Pfeile, die von einem Zustand <strong>wegführen</strong> (Schleife eingeschlossen), ergeben zusammen immer 1: Irgendetwas passiert in der nächsten Minute sicher.</p>`,
          T`<p>\(1 - ${tex(MP[1][0])} = ${tex(MP[1][1])}\). The arrows leading <strong>away</strong> from a state (loop included) always add up to 1: something certainly happens in the next minute.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Lass das Modell laufen. In jeder Minute wird per Zufall einer der Pfeile gewählt, die vom aktuellen Zustand wegführen – mit den Wahrscheinlichkeiten an den Pfeilen. Spiel mindestens 30 Minuten ab.</p>',
          '<p>Let the model run. Every minute, one of the arrows leading away from the current state is chosen at random – with the probabilities on the arrows. Play at least 30 minutes.</p>'),
        widget: (el, api) => chainHopper(el, api, { M: MP, labels: MARKET, letters: MARKET_LETTERS, start: 0, goal: 30 }),
        explain: L('<p>Jeder Lauf sieht anders aus, aber ein Muster kehrt wieder. Schau dir die Phasen an: Wie lange bleibt der Markt jeweils ruhig, wie lange hektisch?</p>',
          '<p>Every run looks different, but one pattern keeps coming back. Look at the phases: how long does the market stay calm each time, and how long hectic?</p>')
      },
      {
        type: 'choice',
        body: L('<p>In den meisten Läufen dauern die ruhigen Phasen deutlich länger als die hektischen. Woran liegt das?</p>',
          '<p>In most runs the calm phases last much longer than the hectic ones. Why is that?</p>'),
        widget: MARKET_DIAGRAM,
        options: [
          { value: 'sticky', label: L('Ruhig bleibt mit 90 % ruhig, hektisch nur mit 60 % hektisch', 'Calm stays calm with 90%, hectic stays hectic with only 60%') },
          { value: 'memory', label: L('Der Markt merkt sich, wie lange er schon ruhig ist', 'The market remembers how long it has been calm'), why: L('Das Modell hat kein Gedächtnis: Jede Minute wird nur aus dem aktuellen Zustand neu ausgelost.', 'The model has no memory: every minute is drawn afresh from the current state only.') },
          { value: 'luck', label: L('Zufall – im nächsten Lauf ist es umgekehrt', 'Chance – in the next run it is the other way round'), why: L('Ein einzelner Lauf schwankt, aber das Muster kommt immer wieder: Der ruhige Zustand ist „klebriger“.', 'A single run varies, but the pattern keeps coming back: the calm state is “stickier”.') }
        ],
        answer: 'sticky',
        explain: L('<p>Je größer die Schleife an einem Zustand, desto länger bleibt die Kette dort im Mittel. Wie lange genau, rechnest du in der letzten Lektion dieses Levels aus.</p>',
          '<p>The larger the loop at a state, the longer the chain stays there on average. Exactly how long is something you will work out in the last lesson of this level.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Der Markt war in den letzten 20 Minuten durchgehend ruhig. Wie wahrscheinlich ist die nächste Minute hektisch – laut Modell?</p>',
          '<p>The market has been calm for the last 20 minutes in a row. How likely is the next minute to be hectic – according to the model?</p>'),
        widget: MARKET_DIAGRAM,
        options: [
          { value: 'same', label: L(T`Genau \(${tex(MP[0][1])}\) – wie nach jeder ruhigen Minute`, T`Exactly \(${tex(MP[0][1])}\) – as after every calm minute`) },
          { value: 'less', label: L(T`Weniger als \(${tex(MP[0][1])}\) – der Markt ist im ruhigen Trott`, T`Less than \(${tex(MP[0][1])}\) – the market is in a calm groove`), why: L('Im Modell zählt nur, dass der Markt jetzt ruhig ist. Wie lange schon, weiß die Kette nicht.', 'In the model only the fact that the market is calm now counts. The chain does not know for how long.') },
          { value: 'more', label: L(T`Mehr als \(${tex(MP[0][1])}\) – Hektik ist überfällig`, T`More than \(${tex(MP[0][1])}\) – a hectic minute is overdue`), why: L('Das ist der Spielerfehlschluss: Nichts ist „überfällig“, wenn der Zufall kein Gedächtnis hat.', 'That is the gambler’s fallacy: nothing is “overdue” when chance has no memory.') }
        ],
        answer: 'same',
        explain: L('<p>Im Modell hängt die nächste Minute <strong>nur vom aktuellen Zustand</strong> ab, nicht vom Weg dorthin – wie beim Brettspiel. Diese Eigenschaft heißt <strong>Markov-Eigenschaft</strong>. Ein Zufallsprozess, der Schritt für Schritt zwischen Zuständen springt und sie erfüllt, heißt <strong>Markov-Kette</strong>.</p>',
          '<p>In the model the next minute depends <strong>only on the current state</strong>, not on the way there – just like the board game. This property is called the <strong>Markov property</strong>. A random process that jumps between states step by step and has this property is called a <strong>Markov chain</strong>.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Wir schreiben \(X_n\) für den Zustand in Minute \(n\). \(X_0 = ${txt(CALM)}\) heißt also: Jetzt ist der Markt ruhig.</p><p>Wie wahrscheinlich ist dann der Verlauf ruhig → ruhig → hektisch, also \(X_1 = ${txt(CALM)}\) und \(X_2 = ${txt(HECTIC)}\)?</p>`,
          T`<p>We write \(X_n\) for the state in minute \(n\). So \(X_0 = ${txt(CALM)}\) means: the market is calm now.</p><p>How likely is the course calm → calm → hectic, that is \(X_1 = ${txt(CALM)}\) and \(X_2 = ${txt(HECTIC)}\)?</p>`),
        widget: MARKET_DIAGRAM,
        answer: PATH_RRH,
        hint: L('Folge den Pfeilen: erst die Schleife an „ruhig“, dann der Pfeil nach „hektisch“.', 'Follow the arrows: first the loop at “calm”, then the arrow to “hectic”.'),
        mistakes: [
          { value: MP[0][1], message: L('Das ist nur der zweite Schritt. Erst muss der Markt eine Minute ruhig bleiben.', 'That is only the second step. First the market has to stay calm for a minute.') },
          { value: clean(MP[0][0] + MP[0][1]), message: L('Addiert ergibt sich 1 – das hieße „sicher“. Für „erst …, dann …“ wird multipliziert.', 'Adding gives 1 – that would mean “certain”. For “first …, then …” you multiply.') }
        ],
        scaffold: {
          body: L(T`<p>Multiplikationssatz: \(P(X_1 = ${txt('r')}, X_2 = ${txt('h')}) = P(X_1 = ${txt('r')}) \cdot P(X_2 = ${txt('h')} \mid X_1 = ${txt('r')})\) mit r = ruhig, h = hektisch. Wie groß ist der zweite Faktor?</p>`,
            T`<p>Multiplication rule: \(P(X_1 = ${txt('c')}, X_2 = ${txt('h')}) = P(X_1 = ${txt('c')}) \cdot P(X_2 = ${txt('h')} \mid X_1 = ${txt('c')})\) with c = calm, h = hectic. What is the second factor?</p>`),
          options: [
            { value: 'a', label: num(MP[0][1]) },
            { value: 'b', label: num(MP[1][0]), why: L('Das ist der Übergang von hektisch nach ruhig.', 'That is the move from hectic to calm.') },
            { value: 'c', label: num(MP[1][1]), why: L('Das ist die Schleife an „hektisch“.', 'That is the loop at “hectic”.') }
          ],
          answer: 'a',
          explain: L('Gegeben X₁ = ruhig ist das einfach der Pfeil ruhig → hektisch: 0,1. Der erste Faktor ist der Pfeil ruhig → ruhig: 0,9.', 'Given X₁ = calm, it is simply the arrow calm → hectic: 0.1. The first factor is the arrow calm → calm: 0.9.')
        },
        explain: L(T`<p>Entlang der Pfeile multiplizieren: \(${tex(MP[0][0])} \cdot ${tex(MP[0][1])} = ${tex(PATH_RRH)}\). Der zweite Faktor ist eine bedingte Wahrscheinlichkeit – und wegen der Markov-Eigenschaft ist sie einfach der Pfeil ab „ruhig“, egal was in Minute 0 war.</p>`,
          T`<p>Multiply along the arrows: \(${tex(MP[0][0])} \cdot ${tex(MP[0][1])} = ${tex(PATH_RRH)}\). The second factor is a conditional probability – and thanks to the Markov property it is simply the arrow leaving “calm”, whatever happened in minute 0.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Als Formel: Kennst du die Gegenwart, ändert zusätzliches Wissen über die Vergangenheit nichts:</p><p>\(P(X_{n+1} = j \mid X_n = i \text{ und alles davor}) = P(X_{n+1} = j \mid X_n = i)\).</p><p>Wie groß ist \(P(X_{n+1} = ${txt(HECTIC)} \mid X_n = ${txt(CALM)},\ X_{n-1} = ${txt(HECTIC)})\)?</p>`,
          T`<p>As a formula: once you know the present, extra knowledge about the past changes nothing:</p><p>\(P(X_{n+1} = j \mid X_n = i \text{ and everything before}) = P(X_{n+1} = j \mid X_n = i)\).</p><p>What is \(P(X_{n+1} = ${txt(HECTIC)} \mid X_n = ${txt(CALM)},\ X_{n-1} = ${txt(HECTIC)})\)?</p>`),
        widget: MARKET_DIAGRAM,
        options: [
          { value: 'a', label: num(MP[0][1]) },
          { value: 'b', label: num(MP[1][0]), why: L('0,4 gehört zum Pfeil hektisch → ruhig. Hektisch war der Markt aber in Minute n − 1 – das ist Vergangenheit.', '0.4 belongs to the arrow hectic → calm. But the market was hectic in minute n − 1 – that is the past.') },
          { value: 'c', label: num(MP[1][1]), why: L('Die Schleife an „hektisch“ gälte, wenn der Markt jetzt hektisch wäre. In Minute n ist er ruhig.', 'The loop at “hectic” would apply if the market were hectic now. In minute n it is calm.') },
          { value: 'd', label: L('nicht bestimmbar', 'cannot be determined'), why: L('Doch: Wegen der Markov-Eigenschaft zählt nur X_n = ruhig.', 'It can: by the Markov property only X_n = calm counts.') }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>Die Bedingung \(X_{n-1} = ${txt(HECTIC)}\) fällt weg, es bleibt \(P(X_{n+1} = ${txt(HECTIC)} \mid X_n = ${txt(CALM)}) = ${tex(MP[0][1])}\) – der Pfeil im Diagramm.</p>`,
          T`<p>The condition \(X_{n-1} = ${txt(HECTIC)}\) drops out, leaving \(P(X_{n+1} = ${txt(HECTIC)} \mid X_n = ${txt(CALM)}) = ${tex(MP[0][1])}\) – the arrow in the diagram.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Du würfelst jeden Tag einmal und addierst die Augenzahl zu deinem Punktestand. Zustand = Punktestand am Abend. Ist das eine Markov-Kette?</p>',
          '<p>You roll a die once every day and add the result to your score. State = score in the evening. Is this a Markov chain?</p>'),
        options: [
          { value: 'yes', label: L('Ja – der nächste Stand hängt nur vom jetzigen Stand und vom neuen Wurf ab', 'Yes – the next score depends only on the current score and the new roll') },
          { value: 'past', label: L('Nein – der Stand hängt ja von allen bisherigen Würfen ab', 'No – the score depends on all the earlier rolls'), why: L('Der jetzige Stand ist aus der Vergangenheit entstanden, das stimmt. Aber kennst du ihn, helfen dir die einzelnen alten Würfe für morgen nicht weiter. Genau das verlangt die Markov-Eigenschaft.', 'The current score did arise from the past, true. But once you know it, the individual old rolls tell you nothing more about tomorrow. That is exactly what the Markov property requires.') },
          { value: 'big', label: L('Nein – der Punktestand kann beliebig groß werden', 'No – the score can grow without limit'), why: L('Viele Zustände sind kein Problem. Es kommt nur darauf an, ob die Gegenwart alles enthält, was die Zukunft braucht.', 'Many states are no problem. All that matters is whether the present contains everything the future needs.') }
        ],
        answer: 'yes',
        explain: L('<p>Markov heißt nicht „ohne Vergangenheit“, sondern: <strong>Die Vergangenheit wirkt nur über die Gegenwart.</strong> Der Punktestand fasst alles Nötige zusammen.</p>',
          '<p>Markov does not mean “without a past” but: <strong>the past acts only through the present.</strong> The score sums up everything needed.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Kurs bewegt sich jede Sekunde einen Tick hoch oder runter. Nach zwei Anstiegen in Folge steigt er mit 70 % weiter, sonst geht es 50 : 50 weiter. Mit dem Zustand „letzte Bewegung“ ist das <strong>keine</strong> Markov-Kette: Die letzte Bewegung allein reicht für den nächsten Schritt nicht.</p><p>Welcher Zustand macht daraus eine Markov-Kette?</p>',
          '<p>A price moves one tick up or down every second. After two rises in a row it rises again with 70%, otherwise it is 50 : 50. With the state “last move” this is <strong>not</strong> a Markov chain: the last move alone is not enough for the next step.</p><p>Which state turns it into a Markov chain?</p>'),
        options: [
          { value: 'two', label: L('Die letzten beiden Bewegungen, etwa „hoch, hoch“', 'The last two moves, e.g. “up, up”') },
          { value: 'prev', label: L('Nur die vorletzte Bewegung', 'Only the move before last'), why: L('Dann fehlt die letzte Bewegung – du brauchst beide.', 'Then the last move is missing – you need both.') },
          { value: 'count', label: L('Die Anzahl aller Anstiege bisher', 'The number of all rises so far'), why: L('Daraus siehst du nicht, ob die letzten beiden Bewegungen Anstiege waren.', 'That does not tell you whether the last two moves were rises.') }
        ],
        answer: 'two',
        explain: L('<p>Mit vier Zuständen (hoch-hoch, hoch-runter, runter-hoch, runter-runter) enthält die Gegenwart wieder alles, was der nächste Schritt braucht. Diesen Trick brauchst du oft: <strong>Pack in den Zustand, was die Zukunft braucht</strong> – dann gilt die Markov-Eigenschaft.</p>',
          '<p>With four states (up-up, up-down, down-up, down-down) the present again holds everything the next step needs. You will use this trick often: <strong>put into the state whatever the future needs</strong> – then the Markov property holds.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Market Maker hält höchstens ein Lot short oder long. Sein Inventar wechselt jede Minute nach diesem Diagramm. Jetzt ist er flach. Wie wahrscheinlich ist der Verlauf flach → long → long → flach?</p>',
          '<p>A market maker holds at most one lot short or long. The inventory changes every minute according to this diagram. Right now it is flat. How likely is the course flat → long → long → flat?</p>'),
        widget: INV_DIAGRAM,
        answer: PATH_FLLF,
        mistakes: distinct(PATH_FLLF, [
          { value: sum([INV[1][2], INV[2][2], INV[2][1]]), message: L('Eine Summe über 1 kann keine Wahrscheinlichkeit sein. Entlang der Pfeile wird multipliziert.', 'A sum above 1 cannot be a probability. You multiply along the arrows.') },
          { value: clean(INV[2][2] * INV[2][1]), message: L('Der erste Pfeil flach → long fehlt.', 'The first arrow flat → long is missing.') },
          { value: clean(INV[1][2] * INV[2][1]), message: L('Die Schleife an „long“ ist ein eigener Schritt und zählt mit.', 'The loop at “long” is a step of its own and counts too.') },
          { value: clean(INV[1][2] * INV[2][2]), message: L('Der letzte Pfeil long → flach fehlt.', 'The last arrow long → flat is missing.') }
        ]),
        explain: L(T`<p>\(${tex(INV[1][2])} \cdot ${tex(INV[2][2])} \cdot ${tex(INV[2][1])} = ${tex(PATH_FLLF)}\). Die Schleife an „long“ ist ein eigener Schritt.</p>`,
          T`<p>\(${tex(INV[1][2])} \cdot ${tex(INV[2][2])} \cdot ${tex(INV[2][1])} = ${tex(PATH_FLLF)}\). The loop at “long” is a step of its own.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Aus einem Stapel mit 5 roten und 5 schwarzen Karten ziehst du nacheinander Karten, <strong>ohne</strong> sie zurückzulegen. Zustand = Farbe der zuletzt gezogenen Karte. Ist das eine Markov-Kette?</p>',
          '<p>From a pile of 5 red and 5 black cards you draw cards one after another <strong>without</strong> putting them back. State = colour of the card drawn last. Is this a Markov chain?</p>'),
        options: [
          { value: 'yes', label: L('Ja – die nächste Farbe hängt nur von der letzten ab', 'Yes – the next colour depends only on the last one'), why: L('Nach „rot“ ist die Chance auf rot mal größer, mal kleiner – je nachdem, wie viele rote Karten schon fehlen. Die letzte Farbe allein verrät das nicht.', 'After “red”, the chance of red is sometimes larger, sometimes smaller – depending on how many red cards are already gone. The last colour alone does not reveal that.') },
          { value: 'no', label: L('Nein – es kommt darauf an, welche Karten schon fehlen', 'No – it depends on which cards are already gone') },
          { value: 'two', label: L('Nein – weil es nur zwei Zustände gibt', 'No – because there are only two states'), why: L('Die Anzahl der Zustände spielt keine Rolle. Es geht darum, ob die Gegenwart genug Information enthält.', 'The number of states does not matter. The question is whether the present holds enough information.') }
        ],
        answer: 'no',
        explain: L('<p>Nach rot, rot, rot, rot ist nur noch 1 von 6 Karten rot; nach schwarz, schwarz, schwarz, rot sind es 4 von 6. Beide Male war die letzte Karte rot – die Zukunft ist aber verschieden. Mit dem Zustand „Anzahl der restlichen roten und schwarzen Karten“ wäre es wieder eine Markov-Kette.</p>',
          '<p>After red, red, red, red only 1 of the 6 remaining cards is red; after black, black, black, red it is 4 of 6. Both times the last card was red – but the future differs. With the state “number of red and black cards left” it would be a Markov chain again.</p>')
      }
    ]
  });

  // ---------- Lesson 2: transition matrices ----------

  // 14 observed trades: 0 = buy, 1 = sell. The last trade is a buy (it has no successor).
  const TRADES = [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0];
  const TC = transCounts(TRADES, 2);
  const BUYS = TRADES.filter((x) => x === 0).length;
  const BUY_SUCC = sum(TC[0]);
  const SELL_SUCC = sum(TC[1]);
  const PAIRS = TRADES.length - 1;
  const P_BB = TC[0][0] / BUY_SUCC;
  const P_SS = TC[1][1] / SELL_SUCC;
  const TRADE_P = [[P_BB, clean(1 - P_BB)], [clean(1 - P_SS), P_SS]];
  const RUNS_BUY = [3, 4, 2];
  const tradeStrip = (el) => el.append(chipRow(TRADES, TRADE_LETTERS), letterLegend(TRADE_LETTERS, TRADE_STATES));
  const CYCLE = [[0.5, 0.5, 0], [0, 0.5, 0.5], [1, 0, 0]];
  const CYCLE_ARROWS = CYCLE.reduce((n, r) => n + r.filter((x) => x > 0).length, 0);
  // Row sums equal column sums, as for one long observed sequence that ends where it started.
  const BOOK_COUNTS = [[20, 15, 5], [15, 27, 8], [5, 8, 17]];
  const N_ND = BOOK_COUNTS[1][2] / sum(BOOK_COUNTS[1]);
  const SPREAD_M = [[0.7, 0.25, 0.05], [0.3, 0.55, 0.15], [0.1, 0.4, 0.5]];

  SL.registerCardLesson({
    id: 'sp4-matrix',
    area: AREA,
    level: 4,
    order: 2,
    title: L('Übergangsmatrizen', 'Transition matrices'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Unten siehst du die letzten 14 Trades in einer Aktie, von links nach rechts. Der letzte war ein Kauf. Was erwartest du für den nächsten Trade?</p>',
          '<p>Below are the last 14 trades in a share, from left to right. The last one was a buy. What do you expect for the next trade?</p>'),
        widget: tradeStrip,
        options: [
          { value: 'buy', label: L('Eher wieder ein Kauf', 'Another buy is more likely'), why: L('Gutes Gespür – Käufe kommen hier oft in Serien. Wir zählen gleich nach.', 'Good instinct – buys often come in runs here. We will count in a moment.') },
          { value: 'sell', label: L('Eher ein Verkauf – es gleicht sich aus', 'A sell is more likely – it evens out'), why: L('„Ausgleich“ wäre der Spielerfehlschluss. Ob es Serien gibt, zeigen die Daten – zählen wir nach.', '“Evening out” would be the gambler’s fallacy. Whether there are runs is something the data can show – let us count.') },
          { value: 'even', label: '50 : 50', why: L('Möglich – wenn der letzte Trade nichts über den nächsten verrät. Prüfen wir es an den Daten.', 'Possible – if the last trade tells you nothing about the next one. Let us check it against the data.') }
        ],
        explain: L('<p>In echten Märkten folgen Käufe oft auf Käufe: Große Orders werden in vielen kleinen Stücken ausgeführt. Eine Markov-Kette mit den Zuständen Kauf und Verkauf kann das abbilden – mit Wahrscheinlichkeiten, die wir aus solchen Daten schätzen.</p>',
          '<p>In real markets buys often follow buys: large orders are executed in many small pieces. A Markov chain with the states buy and sell can capture this – with probabilities that we estimate from data like these.</p>')
      },
      {
        type: 'number',
        body: L('<p>Wie oft folgt in dieser Folge auf einen Kauf <strong>direkt</strong> wieder ein Kauf?</p>', '<p>How often is a buy followed <strong>directly</strong> by another buy in this sequence?</p>'),
        widget: tradeStrip,
        answer: TC[0][0],
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        hint: L('Geh Paar für Paar durch: Trade 1 und 2, Trade 2 und 3, … Zähle die Paare „K K“.', 'Go pair by pair: trades 1 and 2, trades 2 and 3, … Count the pairs “B B”.'),
        mistakes: [
          { value: BUYS, message: L('Das ist die Anzahl aller Käufe. Gezählt werden Paare „K K“ direkt hintereinander.', 'That is the number of all buys. Count pairs “B B” directly after each other.') },
          { value: BUY_SUCC, message: L('Das sind alle Käufe mit einem Nachfolger – bei zweien davon folgt aber ein Verkauf.', 'Those are all buys with a successor – but two of them are followed by a sell.') },
          { value: RUNS_BUY.length, message: L('Das ist die Anzahl der Kauf-Serien. Innerhalb einer Serie gibt es mehrere Paare.', 'That is the number of runs of buys. A run contains several pairs.') }
        ],
        explain: L(T`<p>Die Kauf-Serien sind ${RUNS_BUY.join(', ')} Trades lang. Darin stecken \(${RUNS_BUY.map((r) => r - 1).join(' + ')} = ${TC[0][0]}\) Paare „K K“.</p>`,
          T`<p>The runs of buys are ${RUNS_BUY.join(', ')} trades long. They contain \(${RUNS_BUY.map((r) => r - 1).join(' + ')} = ${TC[0][0]}\) pairs “B B”.</p>`)
      },
      {
        type: 'number',
        given: L('In dieser Folge von ' + TRADES.length + ' Trades folgt ' + TC[0][0] + '-mal auf einen Kauf direkt wieder ein Kauf.',
          'In this sequence of ' + TRADES.length + ' trades, a buy is followed directly by another buy ' + TC[0][0] + ' times.'),
        body: L('<p>Schätze damit die Wahrscheinlichkeit, dass auf einen Kauf wieder ein Kauf folgt.</p>', '<p>Use this to estimate the probability that a buy is followed by another buy.</p>'),
        widget: tradeStrip,
        answer: P_BB,
        answerText: L(TC[0][0] + '/' + BUY_SUCC + ' = ' + num(P_BB), TC[0][0] + '/' + BUY_SUCC + ' = ' + num(P_BB)),
        mistakes: [
          { value: TC[0][0] / BUYS, message: L('Der letzte Kauf hat keinen Nachfolger – er zählt im Nenner nicht mit.', 'The last buy has no successor – it does not count in the denominator.') },
          { value: TC[0][0] / PAIRS, message: L('Das ist der Anteil an allen 13 Paaren. Gezählt wird nur unter den Paaren, die mit einem Kauf beginnen.', 'That is the share of all 13 pairs. Count only among the pairs that start with a buy.') },
          { value: TC[0][0] / TRADES.length, message: L('Teile durch die Käufe mit Nachfolger, nicht durch alle Trades.', 'Divide by the buys that have a successor, not by all trades.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Käufe haben überhaupt einen Nachfolger?</p>', '<p>How many buys have a successor at all?</p>'),
          options: [
            { value: BUY_SUCC, label: String(BUY_SUCC) },
            { value: BUYS, label: String(BUYS), why: L('Der letzte Trade ist ein Kauf – nach ihm kommt nichts mehr.', 'The last trade is a buy – nothing comes after it.') },
            { value: PAIRS, label: String(PAIRS), why: L('So viele Paare gibt es insgesamt, auch solche mit einem Verkauf vorn.', 'That is the number of all pairs, including those that start with a sell.') }
          ],
          answer: BUY_SUCC,
          explain: L(BUYS + ' Käufe, aber nach dem letzten kommt nichts mehr: ' + BUY_SUCC + '.', BUYS + ' buys, but nothing comes after the last one: ' + BUY_SUCC + '.')
        },
        explain: L(T`<p>\(\tfrac{${TC[0][0]}}{${BUY_SUCC}} = ${tex(P_BB)}\). Ebenso für Verkäufe: Alle ${SELL_SUCC} Verkäufe haben einen Nachfolger, ${TC[1][1]}-mal folgt wieder ein Verkauf: \(\tfrac{${TC[1][1]}}{${SELL_SUCC}} = ${tex(P_SS)}\).</p>`,
          T`<p>\(\tfrac{${TC[0][0]}}{${BUY_SUCC}} = ${tex(P_BB)}\). Likewise for sells: all ${SELL_SUCC} sells have a successor, and ${TC[1][1]} times another sell follows: \(\tfrac{${TC[1][1]}}{${SELL_SUCC}} = ${tex(P_SS)}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Aus ${TRADES.length} beobachteten Trades (K = Kauf, V = Verkauf): ${BUY_SUCC} Käufe haben einen nachfolgenden Trade, bei ${TC[0][0]} davon ist er wieder ein Kauf; geschätzt wurde \(\tfrac{${TC[0][0]}}{${BUY_SUCC}} ${approx(P_BB)} ${tex(P_BB, 4)}\).`,
          T`From ${TRADES.length} observed trades (B = buy, S = sell): ${BUY_SUCC} buys have a following trade, and for ${TC[0][0]} of them it is another buy; the estimate was \(\tfrac{${TC[0][0]}}{${BUY_SUCC}} ${approx(P_BB)} ${tex(P_BB, 4)}\).`),
        body: L(T`<p>Schreib \(X_n\) für den \(n\)-ten Trade. Welche bedingte Wahrscheinlichkeit hast du gerade geschätzt?</p>`,
          T`<p>Write \(X_n\) for the \(n\)-th trade. Which conditional probability have you just estimated?</p>`),
        options: [
          { value: 'fwd', label: T`\(P(X_{n+1} = ${txt(KB)} \mid X_n = ${txt(KB)})\)` },
          { value: 'back', label: T`\(P(X_n = ${txt(KB)} \mid X_{n+1} = ${txt(KB)})\)`, why: L('Das ist die umgekehrte Frage: Was kam <em>vor</em> einem Kauf? Du hast gezählt, was <em>nach</em> einem Kauf kommt – und P(A|B) ist nicht P(B|A).', 'That is the reverse question: what came <em>before</em> a buy? You counted what comes <em>after</em> a buy – and P(A|B) is not P(B|A).') },
          { value: 'joint', label: L(T`\(P(X_n = ${txt(KB)} \text{ und } X_{n+1} = ${txt(KB)})\)`, T`\(P(X_n = ${txt(KB)} \text{ and } X_{n+1} = ${txt(KB)})\)`), why: L(T`Das wäre der Anteil der Paare „K K“ an allen 13 Paaren, \(\tfrac{6}{13}\). Du hast aber nur unter den Paaren gezählt, die mit einem Kauf beginnen – die Bedingung schränkt ein.`, T`That would be the share of pairs “B B” among all 13 pairs, \(\tfrac{6}{13}\). But you only counted among the pairs that start with a buy – the condition narrows things down.`) }
        ],
        answer: 'fwd',
        explain: L('<p>Gezählt wurde nur unter den Momenten mit X<sub>n</sub> = Kauf – das schränkt den Ergebnisraum ein, genau wie in Level 2 der Wahrscheinlichkeit. Solche bedingten Wahrscheinlichkeiten für einen Schritt heißen <strong>Übergangswahrscheinlichkeiten</strong>.</p>',
          '<p>You counted only among the moments with X<sub>n</sub> = buy – that narrows the sample space, just as in level 2 of the probability area. Such conditional probabilities for one step are called <strong>transition probabilities</strong>.</p>')
      },
      {
        type: 'info',
        title: L('Die Übergangsmatrix', 'The transition matrix'),
        body: L(T`<p>Alle Übergangswahrscheinlichkeiten kommen in eine Tabelle, Zeile = jetzt, Spalte = nächster Schritt:</p><p>\(P_{ij} = P(X_{n+1} = j \mid X_n = i)\).</p><p>Diese Matrix \(P\) heißt <strong>Übergangsmatrix</strong>. Zeile \(i\) entspricht den Pfeilen, die von Zustand \(i\) wegführen, und ist ein Wahrscheinlichkeitsvektor. Wir nehmen an, dass \(P\) in jedem Schritt dieselbe ist.</p>`,
          T`<p>All transition probabilities go into one table, row = now, column = next step:</p><p>\(P_{ij} = P(X_{n+1} = j \mid X_n = i)\).</p><p>This matrix \(P\) is called the <strong>transition matrix</strong>. Row \(i\) corresponds to the arrows leading away from state \(i\) and is a probability vector. We assume that \(P\) is the same at every step.</p>`),
        widget: (el) => {
          el.appendChild(h('div', { html: matTable(TRADE_P, TRADE_STATES) }));
          stateDiagram(el, TRADE_P, TRADE_STATES);
        }
      },
      {
        type: 'choice',
        body: L('<p>Das Inventar eines Market Makers als Diagramm. Welche Zeile der Übergangsmatrix gehört zu „short“ (Reihenfolge short, flach, long)?</p>',
          '<p>The inventory of a market maker as a diagram. Which row of the transition matrix belongs to “short” (order short, flat, long)?</p>'),
        widget: INV_DIAGRAM,
        options: [
          { value: 'row', label: T`\(${vec(INV[0])}\)` },
          { value: 'col', label: T`\(${vec(col(INV, 0))}\)`, why: L('Das sind die Pfeile, die <em>nach</em> short führen – eine Spalte. Die Zeile sammelt die Pfeile, die von short <em>wegführen</em>.', 'Those are the arrows leading <em>into</em> short – a column. The row collects the arrows leading <em>away</em> from short.') },
          { value: 'two', label: T`\(${vec(INV[0].slice(0, 2))}\)`, why: L('Eine Zeile braucht für jeden Zustand einen Eintrag. Kein Pfeil von short nach long heißt: Dieser Eintrag ist 0.', 'A row needs one entry for every state. No arrow from short to long means: that entry is 0.') }
        ],
        answer: 'row',
        explain: L(T`<p>Von short führen die Schleife (\(${tex(INV[0][0])}\)) und der Pfeil nach flach (\(${tex(INV[0][1])}\)) weg; nach long gibt es keinen Pfeil, also \(P_{13} = 0\). Die ganze Matrix:</p>`,
          T`<p>Leading away from short are the loop (\(${tex(INV[0][0])}\)) and the arrow to flat (\(${tex(INV[0][1])}\)); there is no arrow to long, so \(P_{13} = 0\). The whole matrix:</p>`) + matTable(INV, INV_STATES)
      },
      {
        type: 'number',
        body: L(T`<p>Andersherum: Eine Kette mit den Zuständen 1, 2, 3 hat diese Übergangsmatrix. Wie viele Pfeile hat ihr Diagramm? Schleifen zählen mit.</p>\[M = ${mat(CYCLE)}\]`,
          T`<p>The other way round: a chain with the states 1, 2, 3 has this transition matrix. How many arrows does its diagram have? Loops count.</p>\[M = ${mat(CYCLE)}\]`),
        answer: CYCLE_ARROWS,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: 9, message: L('Ein Eintrag 0 heißt: Dieser Übergang kommt nie vor – dafür gibt es keinen Pfeil.', 'An entry 0 means: this move never happens – there is no arrow for it.') },
          { value: 3, message: L('Die Schleifen (Einträge auf der Diagonale, die nicht 0 sind) zählen mit.', 'The loops (non-zero entries on the diagonal) count too.') }
        ],
        scaffold: {
          body: L('<p>Welcher Eintrag bekommt <strong>keinen</strong> Pfeil?</p>', '<p>Which entry gets <strong>no</strong> arrow?</p>'),
          options: [
            { value: 'zero', label: L('ein Eintrag 0', 'an entry 0') },
            { value: 'diag', label: L('ein Eintrag auf der Diagonale', 'an entry on the diagonal'), why: L('Diagonale heißt: Der Zustand bleibt erhalten – das ist eine Schleife, also ein Pfeil.', 'Diagonal means: the state stays the same – that is a loop, so an arrow.') },
            { value: 'one', label: L('der Eintrag 1', 'the entry 1'), why: L('1 heißt: Dieser Übergang passiert sicher – ein besonders dicker Pfeil.', '1 means: this move happens for sure – a particularly thick arrow.') }
          ],
          answer: 'zero',
          explain: L('Nur Einträge, die nicht 0 sind, werden zu Pfeilen.', 'Only entries that are not 0 become arrows.')
        },
        explain: L('<p>Fünf Einträge sind nicht 0: die Schleifen an 1 und 2 sowie die Pfeile 1 → 2, 2 → 3 und 3 → 1. Die 1 in Zeile 3 heißt: Aus Zustand 3 geht es sicher nach 1.</p>',
          '<p>Five entries are not 0: the loops at 1 and 2 and the arrows 1 → 2, 2 → 3 and 3 → 1. The 1 in row 3 means: from state 3 the chain goes to 1 for sure.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Mit den Reglern stellst du ein, wie „klebrig“ Kauf und Verkauf sind. Darunter siehst du 40 Trades, die das Modell damit erzeugt. Welche Matrix erzeugt lange Serien aus Käufen <strong>und</strong> aus Verkäufen?</p>',
          '<p>The sliders set how “sticky” buys and sells are. Below you see 40 trades the model produces with them. Which matrix produces long runs of buys <strong>and</strong> of sells?</p>'),
        widget: stickyExplorer,
        options: [
          { value: 'sticky', label: T`\(${mat([[0.9, 0.1], [0.1, 0.9]])}\)` },
          { value: 'flip', label: T`\(${mat([[0.1, 0.9], [0.9, 0.1]])}\)`, why: L('Hier wechselt fast jeder Trade die Richtung. Probier es mit den Reglern aus.', 'Here almost every trade switches direction. Try it with the sliders.') },
          { value: 'coin', label: T`\(${mat([[0.5, 0.5], [0.5, 0.5]])}\)`, why: L('Das ist wie Münzwurf: Der letzte Trade verrät nichts. Serien gibt es, aber nur kurze.', 'That is like tossing a coin: the last trade reveals nothing. There are runs, but only short ones.') }
        ],
        answer: 'sticky',
        layout: 'grid',
        explain: L(T`<p>Große Diagonaleinträge \(P_{11}\) und \(P_{22}\) heißen: Jeder Zustand bleibt oft erhalten – lange Serien. Kleine Diagonaleinträge erzeugen ständiges Hin und Her.</p>`,
          T`<p>Large diagonal entries \(P_{11}\) and \(P_{22}\) mean: each state often persists – long runs. Small diagonal entries produce constant back and forth.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Kollege schlägt für die Trades (Kauf, Verkauf) die Matrix \(${mat([[0.7, 0.3], [0.7, 0.3]])}\) vor: Beide Zeilen sind gleich. Was bedeutet das?</p>`,
          T`<p>A colleague proposes the matrix \(${mat([[0.7, 0.3], [0.7, 0.3]])}\) for the trades (buy, sell): both rows are the same. What does that mean?</p>`),
        options: [
          { value: 'indep', label: L('Der nächste Trade hängt gar nicht vom letzten ab', 'The next trade does not depend on the last one at all') },
          { value: 'runs', label: L('Käufe kommen in besonders langen Serien', 'Buys come in particularly long runs'), why: L('Nach einem Verkauf ist ein Kauf genauso wahrscheinlich wie nach einem Kauf. Käufe sind häufiger (70 %), aber der letzte Trade ändert nichts.', 'After a sell a buy is just as likely as after a buy. Buys are more frequent (70%), but the last trade changes nothing.') },
          { value: 'invalid', label: L('Die Matrix ist ungültig', 'The matrix is invalid'), why: L('Alle Einträge sind ≥ 0, und jede Zeile ergibt 1 – sie ist gültig.', 'All entries are ≥ 0 and every row adds up to 1 – it is valid.') }
        ],
        answer: 'indep',
        explain: L(T`<p>Gleiche Zeilen heißen: \(P(X_{n+1} = ${txt(KB)} \mid X_n = i) = ${tex(0.7)}\) für jedes \(i\) – die Bedingung ändert nichts. Das ist genau Unabhängigkeit. Unabhängige Trades sind also ein Sonderfall einer Markov-Kette.</p>`,
          T`<p>Equal rows mean: \(P(X_{n+1} = ${txt(KB)} \mid X_n = i) = ${tex(0.7)}\) for every \(i\) – the condition changes nothing. That is exactly independence. So independent trades are a special case of a Markov chain.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Bei einem Orderbuch wurden 120 Übergänge von einer Minute zur nächsten gezählt: wie oft auf einen Zustand (Zeile) welcher folgte (Spalte).</p>', '<p>For an order book, 120 transitions from one minute to the next were counted: how often each state (row) was followed by each state (column).</p>') +
          matTable(BOOK_COUNTS, BOOK_STATES, { digits: 0 }) +
          L('<p>Schätze die Übergangswahrscheinlichkeit von normal nach tief.</p>', '<p>Estimate the transition probability from normal to deep.</p>'),
        answer: N_ND,
        answerText: L(BOOK_COUNTS[1][2] + '/' + sum(BOOK_COUNTS[1]) + ' = ' + num(N_ND), BOOK_COUNTS[1][2] + '/' + sum(BOOK_COUNTS[1]) + ' = ' + num(N_ND)),
        mistakes: distinct(N_ND, [
          { value: BOOK_COUNTS[1][2] / sum(col(BOOK_COUNTS, 2)), message: L('Du hast durch die Spalte geteilt. Gezählt wird unter den Minuten, in denen das Buch normal <em>war</em>: die Zeile.', 'You divided by the column. Count among the minutes in which the book <em>was</em> normal: the row.') },
          { value: BOOK_COUNTS[1][2] / sum(BOOK_COUNTS.map(sum)), message: L('Das ist der Anteil an allen Übergängen. Die Bedingung „jetzt normal“ schränkt auf die Zeile ein.', 'That is the share of all transitions. The condition “normal now” narrows it down to the row.') }
        ]),
        explain: L(T`<p>Zeile „normal“: \(${plusTex(BOOK_COUNTS[1])} = ${sum(BOOK_COUNTS[1])}\) Übergänge ab normal, davon ${BOOK_COUNTS[1][2]} nach tief: \(\tfrac{${BOOK_COUNTS[1][2]}}{${sum(BOOK_COUNTS[1])}} = ${tex(N_ND)}\).</p>`,
          T`<p>Row “normal”: \(${plusTex(BOOK_COUNTS[1])} = ${sum(BOOK_COUNTS[1])}\) transitions out of normal, ${BOOK_COUNTS[1][2]} of them to deep: \(\tfrac{${BOOK_COUNTS[1][2]}}{${sum(BOOK_COUNTS[1])}} = ${tex(N_ND)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Modell für den Spread (1, 2 oder 3 Ticks), ein Schritt pro Sekunde. Welche Wahrscheinlichkeit gehört an das Fragezeichen?</p>',
          '<p>A model for the spread (1, 2 or 3 ticks), one step per second. Which probability belongs where the question mark is?</p>'),
        widget: diagramWidget(SPREAD_M, SPREAD_STATES, { hide: [1, 1] }),
        answer: SPREAD_M[1][1],
        mistakes: distinct(SPREAD_M[1][1], [
          { value: clean(SPREAD_M[1][0] + SPREAD_M[1][2]), message: L('Das ist die Summe der beiden anderen Pfeile ab „2 Ticks“. Was fehlt noch bis 1?', 'That is the sum of the other two arrows leaving “2 ticks”. What is still missing up to 1?') },
          { value: clean(1 - SPREAD_M[0][1] - SPREAD_M[2][1]), message: L('Du hast die Pfeile ergänzt, die nach „2 Ticks“ führen. Zu 1 ergänzen sich die Pfeile, die wegführen.', 'You completed the arrows leading into “2 ticks”. It is the arrows leading away that add up to 1.') }
        ]),
        explain: L(T`<p>Die Pfeile ab „2 Ticks“: \(1 - ${tex(SPREAD_M[1][0])} - ${tex(SPREAD_M[1][2])} = ${tex(SPREAD_M[1][1])}\). In der Matrix ist das \(P_{22}\).</p>`,
          T`<p>The arrows leaving “2 ticks”: \(1 - ${tex(SPREAD_M[1][0])} - ${tex(SPREAD_M[1][2])} = ${tex(SPREAD_M[1][1])}\). In the matrix this is \(P_{22}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: several steps ----------

  const S_TO_L2 = INV2[0][2];
  const S_TO_F = viaPaths(INV, 0, 1);
  const F_TO_F = viaPaths(INV, 1, 1);
  // Three-step paths from short to long with positive probability.
  const S3_PATHS = [[0, 0, 1, 2], [0, 1, 1, 2], [0, 1, 2, 2]].map((p) => clean(INV[p[0]][p[1]] * INV[p[1]][p[2]] * INV[p[2]][p[3]]));
  const pathFactors = (p) => p.slice(1).map((s, k) => tex(INV[p[k]][s])).join(T` \cdot `);
  const BOOK_NT = viaPaths(BOOK, 1, 0);
  const Q = [[0.8, 0.2], [0.3, 0.7]];
  const Q2 = matMul(Q, Q);
  const Q3 = matMul(Q2, Q);
  const SPREAD2 = [L('eng', 'narrow'), L('weit', 'wide')];

  SL.registerCardLesson({
    id: 'sp4-schritte',
    area: AREA,
    level: 4,
    order: 3,
    title: L('Mehrere Schritte', 'Several steps'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zurück zum Inventar des Market Makers. Er ist jetzt <strong>short</strong>. In einer Minute kann er höchstens flach werden – es gibt keinen Pfeil von short nach long. Kann er in <strong>zwei</strong> Minuten long sein?</p>',
          '<p>Back to the market maker’s inventory. It is <strong>short</strong> now. Within one minute it can at most become flat – there is no arrow from short to long. Can it be long in <strong>two</strong> minutes?</p>'),
        widget: INV_DIAGRAM,
        options: [
          { value: 'no', label: L('Nein – es gibt keinen Pfeil von short nach long', 'No – there is no arrow from short to long'), why: L('In einem Schritt nicht. Aber zwei Schritte können zwei Pfeilen nacheinander folgen …', 'Not in one step. But two steps can follow two arrows one after the other …') },
          { value: 'yes', label: L('Ja – über flach', 'Yes – via flat'), why: L('Genau: short → flach → long folgt zwei vorhandenen Pfeilen.', 'Exactly: short → flat → long follows two existing arrows.') },
          { value: 'two', label: L('Nur, wenn er auf einmal zwei Lots kauft', 'Only if it buys two lots at once'), why: L('Das erlaubt das Modell nicht. Zwei Minuten bieten aber zwei Schritte von je einem Lot.', 'The model does not allow that. But two minutes offer two steps of one lot each.') }
        ],
        explain: L('<p>Der Weg short → flach → long ist möglich. In einer Minute unmöglich, in zwei Minuten möglich – mehrere Schritte öffnen neue Wege.</p>',
          '<p>The path short → flat → long is possible. Impossible in one minute, possible in two – several steps open up new paths.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich ist er nach zwei Minuten long, also \(P(X_2 = ${txt('long')} \mid X_0 = ${txt('short')})\)?</p>`,
          T`<p>How likely is it to be long after two minutes, that is \(P(X_2 = ${txt('long')} \mid X_0 = ${txt('short')})\)?</p>`),
        widget: INV_DIAGRAM,
        answer: S_TO_L2,
        mistakes: [
          { value: clean(INV[0][1] + INV[1][2]), message: L('Entlang eines Weges wird multipliziert, nicht addiert.', 'Along a path you multiply, not add.') },
          { value: INV[1][2], message: L('Das ist nur der zweite Schritt. Erst muss er flach werden.', 'That is only the second step. First it has to become flat.') },
          { value: INV[0][1], message: L('Das ist nur der erste Schritt. Danach muss er noch long werden.', 'That is only the first step. After that it still has to become long.') }
        ],
        explain: L(T`<p>Es gibt nur einen Weg: \(${tex(INV[0][1])} \cdot ${tex(INV[1][2])} = ${tex(S_TO_L2)}\).</p>`, T`<p>There is only one path: \(${tex(INV[0][1])} \cdot ${tex(INV[1][2])} = ${tex(S_TO_L2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Jetzt das Ziel <strong>flach</strong> in zwei Minuten. Über welche Zwischenzustände kann der Weg short → ? → flach führen?</p>',
          '<p>Now the target <strong>flat</strong> in two minutes. Via which intermediate states can the path short → ? → flat go?</p>'),
        widget: INV_DIAGRAM,
        options: [
          { value: 'sf', label: L('über short oder über flach', 'via short or via flat') },
          { value: 'f', label: L('nur über flach', 'only via flat'), why: L('Er kann auch erst short bleiben (Schleife 0,6) und dann flach werden.', 'It can also stay short first (loop 0.6) and then become flat.') },
          { value: 'all', label: L('über alle drei Zustände', 'via all three states'), why: L('Über long geht es nicht: Von short gibt es keinen Pfeil nach long.', 'Not via long: there is no arrow from short to long.') }
        ],
        answer: 'sf',
        explain: L('<p>Zwei Wege: short → short → flach und short → flach → flach. Der Weg über long hat die Wahrscheinlichkeit 0.</p>',
          '<p>Two paths: short → short → flat and short → flat → flat. The path via long has probability 0.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Wie groß ist also \(P(X_2 = ${txt(FLAT)} \mid X_0 = ${txt('short')})\)?</p>`, T`<p>So what is \(P(X_2 = ${txt(FLAT)} \mid X_0 = ${txt('short')})\)?</p>`),
        widget: INV_DIAGRAM,
        answer: INV2[0][1],
        mistakes: distinct(INV2[0][1], [
          { value: S_TO_F[0], message: L('Das ist nur der Weg über short. Der Weg über flach fehlt.', 'That is only the path via short. The path via flat is missing.') },
          { value: S_TO_F[1], message: L('Das ist nur der Weg über flach. Der Weg über short fehlt.', 'That is only the path via flat. The path via short is missing.') },
          { value: INV[0][1], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: clean(INV[0][1] * INV[0][1]), message: L('Einen Eintrag zu quadrieren passt zu keinem Weg. Folge den Pfeilen.', 'Squaring an entry matches no path. Follow the arrows.') },
          { value: clean(INV[0][1] + INV[1][1]), message: L('Entlang jedes Weges wird multipliziert, erst über die Wege addiert.', 'Multiply along each path, and only then add over the paths.') }
        ]),
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist der Weg short → short → flach?</p>', '<p>How likely is the path short → short → flat?</p>'),
          options: [
            { value: 'a', label: num(S_TO_F[0]) },
            { value: 'b', label: num(clean(INV[0][0] * INV[0][0])), why: L('0,6 · 0,6 hieße: zweimal short bleiben.', '0.6 · 0.6 would mean: staying short twice.') },
            { value: 'c', label: '1', why: L('0,6 + 0,4 – addiert statt multipliziert.', '0.6 + 0.4 – added instead of multiplied.') }
          ],
          answer: 'a',
          explain: L('0,6 · 0,4 = 0,24. Genauso rechnest du den anderen Weg.', '0.6 · 0.4 = 0.24. Work out the other path the same way.')
        },
        explain: L(T`<p>\(${tex(INV[0][0])} \cdot ${tex(INV[0][1])} + ${tex(INV[0][1])} \cdot ${tex(INV[1][1])} = ${tex(S_TO_F[0])} + ${tex(S_TO_F[1])} = ${tex(INV2[0][1])}\). Die Wege schließen sich gegenseitig aus, also werden sie addiert.</p><p><strong>Entlang eines Weges multiplizieren, über die Wege addieren.</strong></p>`,
          T`<p>\(${tex(INV[0][0])} \cdot ${tex(INV[0][1])} + ${tex(INV[0][1])} \cdot ${tex(INV[1][1])} = ${tex(S_TO_F[0])} + ${tex(S_TO_F[1])} = ${tex(INV2[0][1])}\). The paths exclude each other, so they are added.</p><p><strong>Multiply along a path, add over the paths.</strong></p>`)
      },
      {
        type: 'info',
        title: L('Über alle Zwischenzustände summieren', 'Summing over all intermediate states'),
        body: L(T`<p>Jeder Weg in zwei Schritten führt von \(i\) über einen Zwischenzustand \(k\) nach \(j\):</p><p>\(P(X_2 = j \mid X_0 = i) = \sum_k P_{ik} P_{kj}\).</p><p>Wähle Start und Ziel und sieh dir alle Wege an. Gestrichelt: ein Übergang mit Wahrscheinlichkeit 0.</p>`,
          T`<p>Every path in two steps leads from \(i\) via an intermediate state \(k\) to \(j\):</p><p>\(P(X_2 = j \mid X_0 = i) = \sum_k P_{ik} P_{kj}\).</p><p>Choose a start and a target and look at all the paths. Dashed: a transition with probability 0.</p>`),
        widget: pathExplorer
      },
      {
        type: 'choice',
        body: L(T`<p>Die Summe \(P_{11}P_{12} + P_{12}P_{22} + P_{13}P_{32}\) kennst du aus Werkzeuge 7. Welche Rechnung ist das?</p>`,
          T`<p>You know the sum \(P_{11}P_{12} + P_{12}P_{22} + P_{13}P_{32}\) from Werkzeuge 7. Which calculation is it?</p>`),
        options: [
          { value: 'p2', label: L(T`Zeile 1 mal Spalte 2 von \(P\) – der Eintrag \((P^2)_{12}\)`, T`Row 1 times column 2 of \(P\) – the entry \((P^2)_{12}\)`) },
          { value: 'rows', label: L(T`Zeile 1 mal Zeile 2 von \(P\)`, T`Row 1 times row 2 of \(P\)`), why: L(T`Zeile 1 mal Zeile 2 wäre \(P_{11}P_{21} + P_{12}P_{22} + P_{13}P_{23}\) – andere Einträge.`, T`Row 1 times row 2 would be \(P_{11}P_{21} + P_{12}P_{22} + P_{13}P_{23}\) – different entries.`) },
          { value: 'sq', label: L(T`Das Quadrat \((P_{12})^2\)`, T`The square \((P_{12})^2\)`), why: L(T`\(P_{12} \cdot P_{12}\) passt zu keinem Weg: Der zweite Schritt startet in 2, nicht in 1.`, T`\(P_{12} \cdot P_{12}\) matches no path: the second step starts in 2, not in 1.`) }
        ],
        answer: 'p2',
        explain: L(T`<p>Die Wahrscheinlichkeit, in zwei Schritten von \(i\) nach \(j\) zu kommen, ist der Eintrag \((P^2)_{ij}\). Die <strong>Zwei-Schritt-Matrix</strong> ist also \(P^2\) – für das Inventar:</p>`,
          T`<p>The probability of getting from \(i\) to \(j\) in two steps is the entry \((P^2)_{ij}\). So the <strong>two-step matrix</strong> is \(P^2\) – for the inventory:</p>`) + matTable(INV2, INV_STATES, { digits: 3 })
      },
      {
        type: 'number',
        body: L(T`<p>Der Market Maker ist jetzt flach. Wie wahrscheinlich ist er in zwei Minuten wieder flach, also \((P^2)_{22}\)?</p>`,
          T`<p>The market maker is flat now. How likely is it to be flat again in two minutes, that is \((P^2)_{22}\)?</p>`),
        widget: tableWidget(INV, INV_STATES),
        answer: INV2[1][1],
        mistakes: distinct(INV2[1][1], [
          { value: F_TO_F[1], message: L('Das ist nur „zweimal flach bleiben“. Die Wege über short und über long fehlen.', 'That is only “staying flat twice”. The paths via short and via long are missing.') },
          { value: INV[1][1], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: F_TO_F[0], message: L('Das ist nur der Weg über short.', 'That is only the path via short.') }
        ]),
        explain: L(T`<p>Drei Wege: über short \(${tex(INV[1][0])} \cdot ${tex(INV[0][1])} = ${tex(F_TO_F[0])}\), über flach \(${tex(INV[1][1])} \cdot ${tex(INV[1][1])} = ${tex(F_TO_F[1])}\), über long \(${tex(INV[1][2])} \cdot ${tex(INV[2][1])} = ${tex(F_TO_F[2])}\). Zusammen \(${tex(INV2[1][1])}\).</p>`,
          T`<p>Three paths: via short \(${tex(INV[1][0])} \cdot ${tex(INV[0][1])} = ${tex(F_TO_F[0])}\), via flat \(${tex(INV[1][1])} \cdot ${tex(INV[1][1])} = ${tex(F_TO_F[1])}\), via long \(${tex(INV[1][2])} \cdot ${tex(INV[2][1])} = ${tex(F_TO_F[2])}\). Together \(${tex(INV2[1][1])}\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Drei Minuten: Wie wahrscheinlich ist ein Market Maker, der jetzt short ist, nach <strong>drei</strong> Minuten long?</p>',
          '<p>Three minutes: how likely is a market maker that is short now to be long after <strong>three</strong> minutes?</p>'),
        widget: INV_DIAGRAM,
        answer: INV3[0][2],
        mistakes: distinct(INV3[0][2], [
          { value: S3_PATHS[0], message: L('Das ist nur einer der möglichen Wege.', 'That is only one of the possible paths.') },
          { value: clean(S3_PATHS[0] + S3_PATHS[1]), message: L('Ein Weg fehlt noch.', 'One path is still missing.') },
          { value: clean(S3_PATHS[0] + S3_PATHS[2]), message: L('Ein Weg fehlt noch.', 'One path is still missing.') },
          { value: S_TO_L2, message: L('Das ist der Wert nach zwei Minuten.', 'That is the value after two minutes.') }
        ]),
        scaffold: {
          body: L('<p>Wie viele Wege mit drei Pfeilen führen von short nach long?</p>', '<p>How many paths with three arrows lead from short to long?</p>'),
          options: [
            { value: 3, label: '3' },
            { value: 1, label: '1', why: L('Es gibt mehr als short → flach → long → long: Er kann auch zuerst short bleiben oder eine Minute flach bleiben.', 'There are more than short → flat → long → long: it can also stay short first or stay flat for a minute.') },
            { value: 9, label: '9', why: L('Das wären alle Paare von Zwischenzuständen – viele davon nutzen einen Pfeil, den es nicht gibt.', 'That would be all pairs of intermediate states – many of them use an arrow that does not exist.') }
          ],
          answer: 3,
          layout: 'grid',
          explain: L('short → short → flach → long, short → flach → flach → long, short → flach → long → long.', 'short → short → flat → long, short → flat → flat → long, short → flat → long → long.')
        },
        explain: L(T`<p>\(${pathFactors([0, 0, 1, 2])} + ${pathFactors([0, 1, 1, 2])} + ${pathFactors([0, 1, 2, 2])} = ${plusTex(S3_PATHS)} = ${tex(INV3[0][2])}\).</p>`,
          T`<p>\(${pathFactors([0, 0, 1, 2])} + ${pathFactors([0, 1, 1, 2])} + ${pathFactors([0, 1, 2, 2])} = ${plusTex(S3_PATHS)} = ${tex(INV3[0][2])}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit mehr Schritten werden es schnell viele Wege. Kürzer: \(P^3 = P^2 \cdot P\). Die erste Zeile von \(P^2\) ist \(${vec(INV2[0])}\). Welche Rechnung ergibt \((P^3)_{13}\)?</p>`,
          T`<p>With more steps the number of paths grows quickly. Shorter: \(P^3 = P^2 \cdot P\). The first row of \(P^2\) is \(${vec(INV2[0])}\). Which calculation gives \((P^3)_{13}\)?</p>`),
        widget: tableWidget(INV, INV_STATES),
        options: [
          { value: 'ok', label: T`\(${dotTex(INV2[0], col(INV, 2))}\)` },
          { value: 'row', label: T`\(${dotTex(INV2[0], INV[0])}\)`, why: L(T`Das ist Zeile 1 von \(P^2\) mal Zeile 1 von \(P\). Aus \(P\) brauchst du die Spalte „long“.`, T`That is row 1 of \(P^2\) times row 1 of \(P\). From \(P\) you need the column “long”.`) },
          { value: 'last', label: T`\(${tex(INV2[0][2])} \cdot ${tex(INV[2][2])}\)`, why: L('Das ist nur der Fall „nach zwei Minuten long und long bleiben“. Der Fall „nach zwei Minuten flach, dann long werden“ fehlt.', 'That is only the case “long after two minutes and staying long”. The case “flat after two minutes, then becoming long” is missing.') }
        ],
        answer: 'ok',
        explain: L(T`<p>\(${dotTex(INV2[0], col(INV, 2))} = ${tex(INV3[0][2])}\) – dasselbe wie mit den drei Wegen. Erst zwei Schritte (\(P^2\)), dann einer (\(P\)). Allgemein gilt \(P^{m+n} = P^m P^n\): Wahrscheinlichkeiten über lange Zeiträume setzen sich aus kürzeren zusammen.</p>`,
          T`<p>\(${dotTex(INV2[0], col(INV, 2))} = ${tex(INV3[0][2])}\) – the same as with the three paths. First two steps (\(P^2\)), then one (\(P\)). In general \(P^{m+n} = P^m P^n\): probabilities over long periods are built from shorter ones.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Inventar ist Risiko. Der Market Maker ist jetzt flach. Wie wahrscheinlich hält er in zwei Minuten Inventar – short oder long?</p>',
          '<p>Inventory is risk. The market maker is flat now. How likely is it to hold inventory – short or long – in two minutes?</p>'),
        widget: tableWidget(INV, INV_STATES),
        answer: clean(1 - INV2[1][1]),
        hint: L('Über das Gegenereignis: Wie wahrscheinlich ist er in zwei Minuten wieder flach?', 'Via the complement: how likely is it to be flat again in two minutes?'),
        mistakes: distinct(clean(1 - INV2[1][1]), [
          { value: INV2[1][1], message: L('Das ist die Chance, wieder flach zu sein.', 'That is the chance of being flat again.') },
          { value: clean(1 - INV[1][1]), message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: INV2[1][2], message: L('Das ist nur long. Short zählt auch als Inventar.', 'That is only long. Short counts as inventory too.') }
        ]),
        explain: L(T`<p>\(1 - (P^2)_{22} = 1 - ${tex(INV2[1][1])} = ${tex(1 - INV2[1][1])}\) – je \(${tex(INV2[1][0])}\) short und long. Obwohl er jetzt flach ist, hält er in zwei Minuten eher Inventar als nicht.</p>`,
          T`<p>\(1 - (P^2)_{22} = 1 - ${tex(INV2[1][1])} = ${tex(1 - INV2[1][1])}\) – \(${tex(INV2[1][0])}\) each for short and long. Although it is flat now, it is more likely than not to hold inventory in two minutes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Orderbuch wechselt jede Minute nach dieser Matrix. Es ist jetzt normal. Wie wahrscheinlich ist es in zwei Minuten dünn?</p>',
          '<p>An order book changes every minute according to this matrix. It is normal now. How likely is it to be thin in two minutes?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES),
        answer: BOOK2[1][0],
        mistakes: distinct(BOOK2[1][0], [
          { value: BOOK[1][0], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: clean(BOOK[1][0] * BOOK[1][0]), message: L('Einen Eintrag zu quadrieren passt zu keinem Weg. Summiere über alle drei Zwischenzustände.', 'Squaring an entry matches no path. Sum over all three intermediate states.') },
          { value: BOOK_NT[0], message: L('Das ist nur der Weg über dünn.', 'That is only the path via thin.') },
          { value: BOOK_NT[1], message: L('Das ist nur der Weg über normal.', 'That is only the path via normal.') },
          { value: dot(BOOK[1], BOOK[0]), message: L('Du hast Zeile mal Zeile gerechnet. Gebraucht wird Zeile „normal“ mal Spalte „dünn“.', 'You computed row times row. You need row “normal” times column “thin”.') }
        ]),
        explain: L(T`<p>Zeile „normal“ mal Spalte „dünn“: \(${dotTex(BOOK[1], col(BOOK, 0))} = ${plusTex(BOOK_NT)} = ${tex(BOOK2[1][0])}\).</p>`,
          T`<p>Row “normal” times column “thin”: \(${dotTex(BOOK[1], col(BOOK, 0))} = ${plusTex(BOOK_NT)} = ${tex(BOOK2[1][0])}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Spread ist eng (Zustand 1) oder weit (Zustand 2), ein Schritt pro Sekunde: \(Q = ${mat(Q)}\). Jetzt ist er eng. Wie wahrscheinlich ist er nach <strong>drei</strong> Sekunden weit?</p>`,
          T`<p>A spread is narrow (state 1) or wide (state 2), one step per second: \(Q = ${mat(Q)}\). It is narrow now. How likely is it to be wide after <strong>three</strong> seconds?</p>`),
        answer: Q3[0][1],
        mistakes: distinct(Q3[0][1], [
          { value: Q[0][1], message: L('Das ist der Wert nach einer Sekunde.', 'That is the value after one second.') },
          { value: Q2[0][1], message: L('Das ist der Wert nach zwei Sekunden.', 'That is the value after two seconds.') },
          { value: clean(Q[0][1] ** 3), message: L(T`\(${tex(Q[0][1])}^3\) hieße dreimal „eng → weit“ – nach dem ersten Sprung ist der Spread aber schon weit.`, T`\(${tex(Q[0][1])}^3\) would mean “narrow → wide” three times – but after the first jump the spread is already wide.`) },
          { value: clean(3 * Q[0][1]), message: L('Die Chance wächst nicht einfach um 0,2 pro Sekunde.', 'The chance does not simply grow by 0.2 per second.') }
        ]),
        explain: L(T`<p>Erst \(Q^2 = ${mat(Q2)}\), dann Zeile 1 von \(Q^2\) mal Spalte 2 von \(Q\): \(${dotTex(Q2[0], col(Q, 1))} = ${tex(Q3[0][1])}\).</p>`,
          T`<p>First \(Q^2 = ${mat(Q2)}\), then row 1 of \(Q^2\) times column 2 of \(Q\): \(${dotTex(Q2[0], col(Q, 1))} = ${tex(Q3[0][1])}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4: the distribution after n steps ----------

  const INV_P1 = iterate([0, 1, 0], INV, 1);
  const INV_P2 = iterate([0, 1, 0], INV, 2);
  const INV_P10 = iterate([0, 1, 0], INV, 10);
  const LONG_AFTER2 = Math.round(1000 * INV_P2[2]);
  const MIX0 = [0.5, 0.5, 0];
  const MIX1 = vecMat(MIX0, INV);
  const A0 = [0.2, 0.8, 0];
  const A1 = vecMat(A0, INV);
  const A2 = vecMat(A1, INV);
  const R = [[0.7, 0.3], [0.4, 0.6]];
  const R1 = vecMat([0.5, 0.5], R);
  const R2 = vecMat(R1, R);
  const R_SQ = matMul(R, R);

  SL.registerCardLesson({
    id: 'sp4-verteilung',
    area: AREA,
    level: 4,
    order: 4,
    title: L('Die Verteilung nach n Schritten', 'The distribution after n steps'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>1000 Market Maker folgen alle demselben Inventar-Modell wie in der letzten Lektion, jeder mit seinem eigenen Zufall. Jetzt sind alle flach. Wie viele davon sind nach 10 Minuten <strong>long</strong>? Schätze.</p>',
          '<p>1000 market makers all follow the same inventory model as in the last lesson, each with its own randomness. Right now all of them are flat. How many of them are <strong>long</strong> after 10 minutes? Estimate.</p>'),
        widget: INV_DIAGRAM,
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 1000, step: 10, value: 500, format: (v) => L(v + ' von 1000', v + ' of 1000') },
        feedback(v) {
          const nudge = v > 500
            ? L(' Kleiner Denkanstoß: Short und long sind in diesem Modell spiegelbildlich – keiner der beiden kann mehr als die Hälfte bekommen.', ' A small nudge: short and long mirror each other in this model – neither can get more than half.')
            : '';
          return L('Deine Schätzung: <strong>' + v + '</strong> von 1000. Merk sie dir – in dieser Lektion rechnest und simulierst du nach.', 'Your estimate: <strong>' + v + '</strong> of 1000. Remember it – in this lesson you will calculate and simulate it.') + nudge;
        }
      },
      {
        type: 'number',
        given: L('1000 Market Maker folgen unabhängig voneinander dem Inventar-Modell im Diagramm (ein Schritt pro Minute); jetzt sind alle flach.',
          '1000 market makers follow the inventory model in the diagram independently of each other (one step per minute); right now all of them are flat.'),
        body: L('<p>Zuerst eine Minute: Wie viele der 1000 Market Maker sind dann <strong>im Mittel</strong> long?</p>', '<p>First one minute: how many of the 1000 market makers are long then <strong>on average</strong>?</p>'),
        widget: INV_DIAGRAM,
        answer: Math.round(1000 * INV_P1[2]),
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: INV_P1[2], message: L('Das ist der Anteil. Gefragt ist die Anzahl von 1000.', 'That is the share. The question asks for the number out of 1000.') },
          { value: Math.round(1000 * INV_P1[1]), message: L('So viele bleiben flach.', 'That many stay flat.') }
        ],
        explain: L(T`<p>Im Mittel wird ein Viertel der flachen long: \(1000 \cdot ${tex(INV[1][2])} = ${Math.round(1000 * INV_P1[2])}\). Ebenso viele werden short, und ${Math.round(1000 * INV_P1[1])} bleiben flach. Die tatsächliche Anzahl schwankt zufällig um diesen Wert.</p>`,
          T`<p>On average a quarter of the flat ones become long: \(1000 \cdot ${tex(INV[1][2])} = ${Math.round(1000 * INV_P1[2])}\). Just as many become short, and ${Math.round(1000 * INV_P1[1])} stay flat. The actual number varies randomly around this value.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Nach einer Minute im Mittel: 250 short, 500 flach, 250 long. Wie viele sind nach <strong>zwei</strong> Minuten im Mittel long?</p>',
          '<p>After one minute on average: 250 short, 500 flat, 250 long. How many are long after <strong>two</strong> minutes on average?</p>'),
        widget: INV_DIAGRAM,
        answer: LONG_AFTER2,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: 250 * INV[2][2], message: L('Das sind nur die, die long bleiben. Von den 500 flachen werden auch welche long.', 'Those are only the ones that stay long. Some of the 500 flat ones become long too.') },
          { value: 500 * INV[1][2], message: L('Das sind nur die neu long gewordenen. Von den 250 long bleiben 60 % long.', 'Those are only the newly long ones. Of the 250 long ones, 60% stay long.') },
          { value: 250, message: L('Die Zahl ändert sich: Es kommen 125 dazu, und 100 gehen nach flach.', 'The number changes: 125 join, and 100 move to flat.') },
          { value: INV_P2[2], message: L('Das ist der Anteil. Gefragt ist die Anzahl von 1000.', 'That is the share. The question asks for the number out of 1000.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 500 <strong>flachen</strong> werden in der zweiten Minute im Mittel long?</p>', '<p>How many of the 500 <strong>flat</strong> ones become long in the second minute on average?</p>'),
          options: [
            { value: 125, label: '125' },
            { value: 250, label: '250', why: L('Von den 500 flachen wird ein Viertel long.', 'A quarter of the 500 flat ones become long.') },
            { value: 300, label: '300', why: L('60 % gilt für die, die schon long sind.', '60% applies to those that are already long.') }
          ],
          answer: 125,
          explain: L('500 · 0,25 = 125. Dazu kommen 250 · 0,6 = 150, die long bleiben.', '500 · 0.25 = 125. Add 250 · 0.6 = 150 that stay long.')
        },
        explain: L(T`<p>\(500 \cdot ${tex(INV[1][2])} + 250 \cdot ${tex(INV[2][2])} = 125 + 150 = ${LONG_AFTER2}\). Von short kommt niemand direkt nach long.</p>`,
          T`<p>\(500 \cdot ${tex(INV[1][2])} + 250 \cdot ${tex(INV[2][2])} = 125 + 150 = ${LONG_AFTER2}\). Nobody gets from short to long directly.</p>`)
      },
      {
        type: 'info',
        title: L('Die Verteilung nach n Schritten', 'The distribution after n steps'),
        body: L(T`<p>Teilt man diese im Mittel erwarteten Anzahlen durch 1000, entsteht für jede Minute ein Wahrscheinlichkeitsvektor \(p_n\). Seine Komponenten sind \(P(X_n = ${txt('short')})\), \(P(X_n = ${txt(FLAT)})\) und \(P(X_n = ${txt('long')})\).</p><p>Die Rechnung kennst du aus Werkzeuge 7 und 8: \(p_{n+1} = p_n P\), also \(p_n = p_0 P^n\). Neu ist die Deutung: \(p_n\) ist die Verteilung des zufälligen Zustands \(X_n\).</p>`,
          T`<p>Dividing these expected counts by 1000 gives a probability vector \(p_n\) for every minute. Its components are \(P(X_n = ${txt('short')})\), \(P(X_n = ${txt(FLAT)})\) and \(P(X_n = ${txt('long')})\).</p><p>You know the calculation from Werkzeuge 7 and 8: \(p_{n+1} = p_n P\), so \(p_n = p_0 P^n\). What is new is the meaning: \(p_n\) is the distribution of the random state \(X_n\).</p>`),
        widget: (el) => el.appendChild(h('div', { class: 'table-scroll' }, SL.ui.statTable(['n'].concat(INV_STATES), [[0, [0, 1, 0]], [1, INV_P1], [2, INV_P2]].map(([k, p]) => [String(k)].concat(p.map((x) => num(x, 3)))))))
      },
      {
        type: 'choice',
        body: L(T`<p>Startet die Kette sicher in short, ist \(p_0 = ${vec([1, 0, 0])}\). Was ist dann \(p_n = p_0 P^n\)?</p>`,
          T`<p>If the chain starts in short for sure, then \(p_0 = ${vec([1, 0, 0])}\). What is \(p_n = p_0 P^n\) then?</p>`),
        options: [
          { value: 'row', label: L(T`die erste Zeile von \(P^n\)`, T`the first row of \(P^n\)`) },
          { value: 'col', label: L(T`die erste Spalte von \(P^n\)`, T`the first column of \(P^n\)`), why: L(T`Ein Zeilenvektor \(${vec([1, 0, 0])}\) links wählt eine Zeile aus. Die Spalte sammelt, was <em>nach</em> short führt.`, T`A row vector \(${vec([1, 0, 0])}\) on the left picks out a row. The column collects what leads <em>into</em> short.`) },
          { value: 'diag', label: L(T`der Eintrag \((P^n)_{11}\) allein`, T`the entry \((P^n)_{11}\) alone`), why: L(T`\(p_n\) ist ein ganzer Vektor mit drei Komponenten – \((P^n)_{11}\) ist nur die erste.`, T`\(p_n\) is a whole vector with three components – \((P^n)_{11}\) is only the first.`) }
        ],
        answer: 'row',
        explain: L(T`<p>\(${vec([1, 0, 0])} P^n\) ist die erste Zeile von \(P^n\): \(P(X_n = j \mid X_0 = ${txt('short')}) = (P^n)_{1j}\). Die Mehr-Schritt-Wahrscheinlichkeiten der letzten Lektion sind also Verteilungen für einen sicheren Start.</p>`,
          T`<p>\(${vec([1, 0, 0])} P^n\) is the first row of \(P^n\): \(P(X_n = j \mid X_0 = ${txt('short')}) = (P^n)_{1j}\). So the several-step probabilities of the last lesson are distributions for a certain start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Market Maker startet sicher short. Wie groß ist \(P(X_2 = ${txt(FLAT)})\)?</p>`, T`<p>The market maker starts short for sure. What is \(P(X_2 = ${txt(FLAT)})\)?</p>`),
        widget: tableWidget(INV, INV_STATES),
        answer: INV2[0][1],
        hint: L('Das hast du in der letzten Lektion schon gerechnet: zwei Wege, über short und über flach.', 'You worked this out in the last lesson: two paths, via short and via flat.'),
        mistakes: distinct(INV2[0][1], [
          { value: INV[0][1], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: INV2[1][1], message: L('Das gilt für einen Start in flach.', 'That holds for a start in flat.') },
          { value: S_TO_F[0], message: L('Das ist nur der Weg über short.', 'That is only the path via short.') }
        ]),
        explain: L(T`<p>\(${tex(INV[0][0])} \cdot ${tex(INV[0][1])} + ${tex(INV[0][1])} \cdot ${tex(INV[1][1])} = ${tex(INV2[0][1])}\), ganz: \(p_2 = ${vec(INV2[0])}\).</p>`,
          T`<p>\(${tex(INV[0][0])} \cdot ${tex(INV[0][1])} + ${tex(INV[0][1])} \cdot ${tex(INV[1][1])} = ${tex(INV2[0][1])}\), in full: \(p_2 = ${vec(INV2[0])}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Oft ist schon der Start unsicher: Du weißt nicht, ob deine letzte Kauforder ausgeführt wurde. Mit 50 % bist du noch short, mit 50 % schon flach: \(p_0 = ${vec(MIX0)}\). Wie groß ist \(P(X_1 = ${txt(FLAT)})\)?</p>`,
          T`<p>Often even the start is uncertain: you do not know whether your last buy order was executed. With 50% you are still short, with 50% already flat: \(p_0 = ${vec(MIX0)}\). What is \(P(X_1 = ${txt(FLAT)})\)?</p>`),
        widget: tableWidget(INV, INV_STATES),
        answer: MIX1[1],
        mistakes: distinct(MIX1[1], [
          { value: INV[0][1], message: L('Das gilt nur, wenn du sicher short startest.', 'That only holds if you start short for sure.') },
          { value: INV[1][1], message: L('Das gilt nur, wenn du sicher flach startest.', 'That only holds if you start flat for sure.') },
          { value: clean(INV[0][1] + INV[1][1]), message: L('Die beiden Zeilen müssen mit je 0,5 gewichtet werden.', 'Each of the two rows has to be weighted by 0.5.') }
        ]),
        scaffold: {
          body: L('<p>Denk an 1000 Market Maker: 500 short, 500 flach. Wie viele der 500 short sind eine Minute später im Mittel flach?</p>', '<p>Think of 1000 market makers: 500 short, 500 flat. How many of the 500 short ones are flat one minute later on average?</p>'),
          options: [
            { value: 200, label: '200' },
            { value: 250, label: '250', why: L('Ein Viertel gilt für flach → long. Von short wird man mit 40 % flach.', 'A quarter applies to flat → long. From short you become flat with 40%.') },
            { value: 300, label: '300', why: L('60 % bleiben short.', '60% stay short.') }
          ],
          answer: 200,
          explain: L('500 · 0,4 = 200; dazu kommen 500 · 0,5 = 250, die flach bleiben.', '500 · 0.4 = 200; add 500 · 0.5 = 250 that stay flat.')
        },
        explain: L(T`<p>\(p_0\) mal Spalte „flach“: \(${dotTex(MIX0, col(INV, 1))} = ${tex(MIX1[1])}\). Ganz: \(p_1 = ${vec(MIX1)}\).</p>`,
          T`<p>\(p_0\) times the column “flat”: \(${dotTex(MIX0, col(INV, 1))} = ${tex(MIX1[1])}\). In full: \(p_1 = ${vec(MIX1)}\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt im Großen: 1000 simulierte Market Maker, jeder mit eigenem Zufall. Die Balken zeigen die berechnete Wahrscheinlichkeit aus \(p_0 P^n\), die Punkte den Anteil der simulierten Market Maker im gewählten Zustand. Klicke Minute für Minute weiter.</p>`,
          T`<p>Now on a large scale: 1000 simulated market makers, each with its own randomness. The bars show the probability calculated from \(p_0 P^n\), the dots the share of simulated market makers in the chosen state. Click on minute by minute.</p>`),
        widget: populationSim,
        explain: L('<p>Probier auch „alle short“ und die anderen Zustände aus.</p>', '<p>Try “all short” and the other states as well.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: 1000 Market Maker folgen dem Inventar-Modell (short, flach, long; ein Schritt pro Minute), jeder mit eigenem Zufall; Minute für Minute zeigen die Balken die berechnete Wahrscheinlichkeit aus \(p_0 P^n\), die Punkte den simulierten Anteil der 1000 im gewählten Zustand.`,
          T`Simulation: 1000 market makers follow the inventory model (short, flat, long; one step per minute), each with its own randomness; minute by minute the bars show the probability calculated from \(p_0 P^n\), the dots the simulated share of the 1000 in the chosen state.`),
        body: L('<p>Wie passen die Punkte (Simulation) zu den Balken (Rechnung)?</p>', '<p>How do the dots (simulation) relate to the bars (calculation)?</p>'),
        options: [
          { value: 'close', label: L('Sie liegen nahe an den Balken, aber selten genau darauf', 'They lie close to the bars, but rarely exactly on them') },
          { value: 'exact', label: L('Sie liegen genau auf den Balken', 'They lie exactly on the bars'), why: L('Bei 1000 zufälligen Ketten schwankt ein Anteil um etwa einen bis drei Prozentpunkte.', 'With 1000 random chains a share fluctuates by about one to three percentage points.') },
          { value: 'apart', label: L('Sie haben mit den Balken wenig zu tun', 'They have little to do with the bars'), why: L('Schau genauer hin: Die Punkte folgen den Balken Minute für Minute.', 'Look more closely: the dots follow the bars minute by minute.') }
        ],
        answer: 'close',
        explain: L(T`<p>\(p_n\) sagt, welcher Anteil vieler gleichartiger Ketten in Minute \(n\) in welchem Zustand ist – so wie eine Wahrscheinlichkeit ein langfristiger Anteil ist. Nach 10 Minuten sind im Mittel etwa ${Math.round(1000 * INV_P10[2])} von 1000 long (\(P(X_{10} = ${txt('long')}) \approx ${tex(INV_P10[2], 3)}\)). Vergleiche mit deiner Schätzung vom Anfang.</p>`,
          T`<p>\(p_n\) tells you what share of many chains of the same kind is in which state in minute \(n\) – just as a probability is a long-run share. After 10 minutes about ${Math.round(1000 * INV_P10[2])} of 1000 are long on average (\(P(X_{10} = ${txt('long')}) \approx ${tex(INV_P10[2], 3)}\)). Compare with your estimate from the start.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein einzelner Market Maker startet flach. In Minute 3 schaust du nach: Er ist long. Was ist jetzt die beste Vorhersage für Minute 4?</p>',
          '<p>A single market maker starts flat. In minute 3 you check: it is long. What is now the best forecast for minute 4?</p>'),
        widget: tableWidget(INV, INV_STATES, { hlRow: 2 }),
        options: [
          { value: 'row', label: L(T`Die Zeile „long“ von \(P\): \(${vec(INV[2])}\)`, T`The row “long” of \(P\): \(${vec(INV[2])}\)`) },
          { value: 'p4', label: L(T`\(p_4 = p_0 P^4\), gerechnet vom Start aus`, T`\(p_4 = p_0 P^4\), calculated from the start`), why: L('Diese Rechnung kennt nur den Start. Du weißt jetzt mehr: X₃ = long. Wegen der Markov-Eigenschaft rechnest du einfach von dort neu.', 'That calculation only knows the start. You now know more: X₃ = long. Thanks to the Markov property you simply start the calculation again from there.') },
          { value: 'p3', label: L(T`\(p_3\), weil sich in einer Minute wenig ändert`, T`\(p_3\), because little changes in one minute`), why: L('p₃ war die Vorhersage für Minute 3, bevor du nachgeschaut hast. Jetzt kennst du X₃ genau.', 'p₃ was the forecast for minute 3 before you checked. Now you know X₃ exactly.') }
        ],
        answer: 'row',
        explain: L(T`<p>Sobald du den aktuellen Zustand kennst, startest du die Rechnung dort neu – mit \(${vec([0, 0, 1])}\) als neuem Startvektor. Die Vergangenheit davor spielt keine Rolle: die Markov-Eigenschaft in Aktion.</p>`,
          T`<p>As soon as you know the current state, you restart the calculation from there – with \(${vec([0, 0, 1])}\) as the new start vector. The past before it does not matter: the Markov property in action.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Startverteilung \(p_0 = ${vec(A0)}\) für (short, flach, long). Wie groß ist \(P(X_2 = ${txt('long')})\)?</p>`,
          T`<p>Start distribution \(p_0 = ${vec(A0)}\) for (short, flat, long). What is \(P(X_2 = ${txt('long')})\)?</p>`),
        widget: tableWidget(INV, INV_STATES),
        answer: A2[2],
        mistakes: distinct(A2[2], [
          { value: A1[2], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: INV2[1][2], message: L('Das gilt nur für einen sicheren Start in flach.', 'That only holds for a certain start in flat.') },
          { value: clean(A0[1] * INV2[1][2]), message: L('Der Anteil, der short startet, fehlt.', 'The share that starts short is missing.') }
        ]),
        explain: L(T`<p>Erst \(p_1 = p_0 P = ${vec(A1)}\), dann \(p_1\) mal Spalte „long“: \(${dotTex(A1, col(INV, 2))} = ${tex(A2[2])}\).</p>`,
          T`<p>First \(p_1 = p_0 P = ${vec(A1)}\), then \(p_1\) times the column “long”: \(${dotTex(A1, col(INV, 2))} = ${tex(A2[2])}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein anderer Markt (ruhig, hektisch) mit \(R = ${mat(R)}\). Über den Start weißt du nur: 50 : 50, also \(p_0 = ${vec([0.5, 0.5])}\). Wie wahrscheinlich ist der Markt nach zwei Minuten hektisch?</p>`,
          T`<p>Another market (calm, hectic) with \(R = ${mat(R)}\). About the start you only know: 50 : 50, so \(p_0 = ${vec([0.5, 0.5])}\). How likely is the market to be hectic after two minutes?</p>`),
        answer: R2[1],
        mistakes: distinct(R2[1], [
          { value: R1[1], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: R_SQ[0][1], message: L('Das gilt nur für einen sicheren Start in ruhig.', 'That only holds for a certain start in calm.') },
          { value: R_SQ[1][1], message: L('Das gilt nur für einen sicheren Start in hektisch.', 'That only holds for a certain start in hectic.') }
        ]),
        explain: L(T`<p>\(p_1 = p_0 R = ${vec(R1)}\), dann \(p_2 = p_1 R = ${vec(R2)}\). Hektisch: \(${dotTex(R1, col(R, 1))} = ${tex(R2[1])}\).</p>`,
          T`<p>\(p_1 = p_0 R = ${vec(R1)}\), then \(p_2 = p_1 R = ${vec(R2)}\). Hectic: \(${dotTex(R1, col(R, 1))} = ${tex(R2[1])}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5: an order book as a Markov chain ----------

  const BOOK_DIAGRAM = diagramWidget(BOOK, BOOK_STATES);
  const PHASE = BOOK.map((r, i) => clean(1 / (1 - r[i])));
  const SPREAD1 = dot(BOOK[0], SPREAD);
  const BOOK_TT = viaPaths(BOOK, 0, 0);

  SL.registerCardLesson({
    id: 'sp4-orderbuch',
    area: AREA,
    level: 4,
    order: 5,
    title: L('Ein Orderbuch als Markov-Kette', 'An order book as a Markov chain'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Orderbuch wird jede Minute als dünn, normal oder tief eingestuft – das Modell aus Werkzeuge 7, jetzt als Diagramm. Ist das Buch dünn, bleibt es mit 50 % dünn. Wie lange dauert eine dünne Phase im Mittel?</p>',
          '<p>An order book is classified as thin, normal or deep every minute – the model from Werkzeuge 7, now as a diagram. If the book is thin, it stays thin with 50%. How long does a thin phase last on average?</p>'),
        widget: BOOK_DIAGRAM,
        options: [
          { value: 1, label: L('etwa 1 Minute', 'about 1 minute'), why: L('Jede Phase dauert mindestens eine Minute – oft aber länger, denn mit 50 % geht sie weiter.', 'Every phase lasts at least one minute – but often longer, because with 50% it continues.') },
          { value: 2, label: L('etwa 2 Minuten', 'about 2 minutes'), why: L('Ein guter Tipp – wir prüfen ihn gleich.', 'A good guess – we will check it shortly.') },
          { value: 5, label: L('etwa 5 Minuten', 'about 5 minutes'), why: L('Jede Minute endet die Phase mit 50 % – fünf Minuten am Stück sind schon selten.', 'Every minute the phase ends with 50% – five minutes in a row are already rare.') }
        ],
        explain: L('<p>Simulieren wir es – und rechnen es danach mit einem einfachen Zählargument nach.</p>', '<p>Let us simulate it – and then check it with a simple counting argument.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Aus welchem Zustand springt das Buch in einer Minute am seltensten nach <strong>tief</strong>?</p>', '<p>From which state does the book jump to <strong>deep</strong> least often within a minute?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES, { hlCol: 2 }),
        options: [
          { value: 0, label: THIN },
          { value: 1, label: NORMAL, why: L(T`Aus normal: \(P_{23} = ${tex(BOOK[1][2])}\) – aus dünn nur \(${tex(BOOK[0][2])}\).`, T`From normal: \(P_{23} = ${tex(BOOK[1][2])}\) – from thin only \(${tex(BOOK[0][2])}\).`) },
          { value: 2, label: DEEP, why: L(T`Ein tiefes Buch springt nicht nach tief, es bleibt tief – mit \(${tex(BOOK[2][2])}\).`, T`A deep book does not jump to deep, it stays deep – with \(${tex(BOOK[2][2])}\).`) }
        ],
        answer: 0,
        layout: 'grid',
        explain: L(T`<p>Die Spalte „tief“ sammelt alle Wege nach tief: \(${tex(BOOK[0][2])}\) aus dünn, \(${tex(BOOK[1][2])}\) aus normal, \(${tex(BOOK[2][2])}\) aus tief. Ein dünnes Buch wird also selten in einer Minute tief – meist geht es über normal.</p>`,
          T`<p>The column “deep” collects all ways into deep: \(${tex(BOOK[0][2])}\) from thin, \(${tex(BOOK[1][2])}\) from normal, \(${tex(BOOK[2][2])}\) from deep. So a thin book rarely becomes deep within one minute – usually it goes via normal.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Simuliere das Orderbuch mindestens 500 Minuten lang. Eine <strong>Phase</strong> ist eine ununterbrochene Folge von Minuten im selben Zustand. Die Tabelle zählt Minuten und Phasen je Zustand; „Ø Phase“ ist die mittlere Phasenlänge in Minuten.</p>',
          '<p>Simulate the order book for at least 500 minutes. A <strong>phase</strong> is an unbroken stretch of minutes in the same state. The table counts minutes and phases per state; “mean phase” is the mean phase length in minutes.</p>'),
        widget: bookPhases,
        explain: L('<p>Mittlere Phasenlänge = Minuten im Zustand geteilt durch die Anzahl der Phasen.</p>', '<p>Mean phase length = minutes in the state divided by the number of phases.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Eine dünne Phase umfasst aufeinanderfolgende Minuten im Zustand „dünn“. Die Darstellung zeigt die gemessenen Phasendauern in Minuten.',
          'A thin phase consists of consecutive minutes in the state “thin”. The display shows the measured phase durations in minutes.'),
        body: L('<p>Wie lange dauerte eine dünne Phase in deiner Simulation im Mittel?</p>', '<p>How long did a thin phase last on average in your simulation?</p>'),
        options: [
          { value: 1, label: L('etwa 1 Minute', 'about 1 minute'), why: L('Schau in die Tabelle, Spalte „Ø Phase“, Zeile „dünn“.', 'Look at the table, column “mean phase”, row “thin”.') },
          { value: 2, label: L('etwa 2 Minuten', 'about 2 minutes') },
          { value: 5, label: L('etwa 5 Minuten', 'about 5 minutes'), why: L('Schau in die Tabelle, Spalte „Ø Phase“, Zeile „dünn“.', 'Look at the table, column “mean phase”, row “thin”.') }
        ],
        answer: 2,
        layout: 'grid',
        explain: L('<p>Bei vielen simulierten Minuten liegt der Wert nahe bei 2 Minuten; einzelne Läufe schwanken etwas. Warum gerade 2? Das zeigt ein Zählargument.</p>',
          '<p>With many simulated minutes the value is close to 2 minutes; single runs vary a little. Why exactly 2? A counting argument shows it.</p>')
      },
      {
        type: 'number',
        body: L('<p>Stell dir 1000 dünne Minuten vor. Nach wie vielen davon ist das Buch in der nächsten Minute <strong>nicht mehr</strong> dünn?</p>',
          '<p>Imagine 1000 thin minutes. After how many of them is the book <strong>no longer</strong> thin in the next minute?</p>'),
        widget: BOOK_DIAGRAM,
        answer: Math.round(1000 * (1 - BOOK[0][0])),
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        hint: L('Ein dünnes Buch bleibt mit 50 % dünn.', 'A thin book stays thin with 50%.'),
        mistakes: [
          { value: 1 - BOOK[0][0], message: L('Das ist der Anteil. Gefragt ist die Anzahl von 1000.', 'That is the share. The question asks for the number out of 1000.') },
          { value: Math.round(1000 * BOOK[0][1]), message: L('Das ist nur der Wechsel nach normal. Auch der Wechsel nach tief beendet die dünne Phase.', 'That is only the switch to normal. The switch to deep also ends the thin phase.') }
        ],
        explain: L(T`<p>\(1000 \cdot (1 - ${tex(BOOK[0][0])}) = 500\). Jede dieser 500 Minuten ist die letzte Minute einer dünnen Phase.</p>`,
          T`<p>\(1000 \cdot (1 - ${tex(BOOK[0][0])}) = 500\). Each of these 500 minutes is the last minute of a thin phase.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Jede dünne Phase endet genau einmal. Die 1000 dünnen Minuten verteilen sich also auf etwa 500 Phasen. Wie viele Minuten dauert eine dünne Phase im Mittel?</p>',
          '<p>Every thin phase ends exactly once. So the 1000 thin minutes are spread over about 500 phases. How many minutes does a thin phase last on average?</p>'),
        answer: PHASE[0],
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 0.5, message: L('Umgekehrt: Minuten pro Phase, nicht Phasen pro Minute.', 'The other way round: minutes per phase, not phases per minute.') },
          { value: 500, message: L('Das ist die Anzahl der Phasen.', 'That is the number of phases.') }
        ],
        explain: L(T`<p>\(\tfrac{1000}{500} = 2\) Minuten. Allgemein: Bleibt ein Zustand mit Wahrscheinlichkeit \(P_{ii}\) erhalten, dauert eine Phase dort im Mittel</p>\[\frac{1}{1 - P_{ii}}\ \text{Schritte}.\]`,
          T`<p>\(\tfrac{1000}{500} = 2\) minutes. In general: if a state persists with probability \(P_{ii}\), a phase there lasts on average</p>\[\frac{1}{1 - P_{ii}}\ \text{steps}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein tiefes Buch bleibt mit \(${tex(BOOK[2][2])}\) tief. Wie lange dauert eine tiefe Phase im Mittel?</p>`, T`<p>A deep book stays deep with \(${tex(BOOK[2][2])}\). How long does a deep phase last on average?</p>`),
        answer: PHASE[2],
        unit: MINUTES,
        percentHint: false,
        mistakes: distinct(PHASE[2], [
          { value: 1 / BOOK[2][2], message: L('Im Nenner steht die Chance, die Phase zu beenden: 1 − 0,6.', 'The denominator is the chance of ending the phase: 1 − 0.6.') },
          { value: clean(1 - BOOK[2][2]), message: L('Das ist die Chance, die Phase zu beenden. Wie viele Minuten pro Phase ergibt das?', 'That is the chance of ending the phase. How many minutes per phase does that give?') },
          { value: clean(BOOK[2][2] / (1 - BOOK[2][2])), message: L('Du hast nur die Minuten nach der ersten gezählt. Die erste Minute gehört zur Phase dazu.', 'You only counted the minutes after the first one. The first minute belongs to the phase too.') }
        ]),
        scaffold: {
          body: L('<p>Wie viele von 1000 tiefen Minuten beenden eine tiefe Phase?</p>', '<p>How many of 1000 deep minutes end a deep phase?</p>'),
          options: [
            { value: 400, label: '400' },
            { value: 600, label: '600', why: L('So viele bleiben tief.', 'That many stay deep.') },
            { value: 100, label: '100', why: L('Das ist nur der Wechsel nach dünn. Auch der Wechsel nach normal beendet die Phase.', 'That is only the switch to thin. The switch to normal also ends the phase.') }
          ],
          answer: 400,
          layout: 'grid',
          explain: L('1000 · 0,4 = 400 Phasen in 1000 Minuten.', '1000 · 0.4 = 400 phases in 1000 minutes.')
        },
        explain: L(T`<p>\(\tfrac{1}{1 - ${tex(BOOK[2][2])}} = \tfrac{1}{${tex(1 - BOOK[2][2])}} = ${tex(PHASE[2])}\) Minuten. Normal hält ebenso lange. Für einen Market Maker heißt das: Eine dünne Phase mit weitem Spread ist meist nach ein, zwei Minuten vorbei.</p>`,
          T`<p>\(\tfrac{1}{1 - ${tex(BOOK[2][2])}} = \tfrac{1}{${tex(1 - BOOK[2][2])}} = ${tex(PHASE[2])}\) minutes. Normal lasts just as long. For a market maker this means: a thin phase with a wide spread is usually over after a minute or two.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Der Spread hängt vom Zustand ab: dünn 3 Ticks, normal 2 Ticks, tief 1 Tick. Das Buch ist jetzt dünn. Welchen Spread erwartest du in der <strong>nächsten</strong> Minute im Mittel?</p>',
          '<p>The spread depends on the state: thin 3 ticks, normal 2 ticks, deep 1 tick. The book is thin now. What spread do you expect on average in the <strong>next</strong> minute?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES, { hlRow: 0 }),
        answer: SPREAD1,
        unit: TICKS,
        percentHint: false,
        mistakes: distinct(SPREAD1, [
          { value: SPREAD[0], message: L('Das ist der Spread jetzt. Gefragt ist der Mittelwert in einer Minute.', 'That is the spread now. The question asks for the average in one minute.') },
          { value: 2, message: L('(3 + 2 + 1)/3 gewichtet alle Zustände gleich. Gewichte mit der Zeile „dünn“.', '(3 + 2 + 1)/3 weights all states equally. Weight with the row “thin”.') },
          { value: dot(col(BOOK, 0), SPREAD), message: L('Du hast mit der Spalte „dünn“ gewichtet. Wohin es von dünn aus geht, steht in der Zeile.', 'You weighted with the column “thin”. Where the book goes from thin is in the row.') }
        ]),
        scaffold: {
          body: L('<p>Mit welchen Wahrscheinlichkeiten gewichtest du die drei Spreads?</p>', '<p>Which probabilities do you weight the three spreads with?</p>'),
          options: [
            { value: 'row', label: L(T`mit der Zeile „dünn“: \(${vec(BOOK[0])}\)`, T`with the row “thin”: \(${vec(BOOK[0])}\)`) },
            { value: 'col', label: L(T`mit der Spalte „dünn“: \(${vec(col(BOOK, 0))}\)`, T`with the column “thin”: \(${vec(col(BOOK, 0))}\)`), why: L('Die Spalte sagt, wie man nach dünn kommt – nicht, wohin es von dünn aus geht.', 'The column says how you get to thin – not where the book goes from thin.') },
            { value: 'third', label: L('mit je einem Drittel', 'with one third each'), why: L('Die drei Zustände sind in der nächsten Minute nicht gleich wahrscheinlich.', 'The three states are not equally likely in the next minute.') }
          ],
          answer: 'row',
          explain: L('Die Zeile „dünn“ ist die Verteilung der nächsten Minute.', 'The row “thin” is the distribution of the next minute.')
        },
        explain: L(T`<p>Gewichtet mit der Zeile „dünn“: \(${dotTex(BOOK[0], SPREAD)} = ${tex(SPREAD1)}\) Ticks. Der weite Spread von 3 Ticks hält im Mittel nicht lange.</p>`,
          T`<p>Weighted with the row “thin”: \(${dotTex(BOOK[0], SPREAD)} = ${tex(SPREAD1)}\) ticks. On average, the wide spread of 3 ticks does not last long.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Und in zwei Minuten: Wie wahrscheinlich ist das Buch dann dünn, wenn es jetzt dünn ist?</p>', '<p>And in two minutes: how likely is the book to be thin then, if it is thin now?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES),
        answer: BOOK2[0][0],
        mistakes: distinct(BOOK2[0][0], [
          { value: BOOK_TT[0], message: L('Das ist nur „zweimal dünn bleiben“. Das Buch kann auch zwischendurch normal oder tief werden und zurückkehren.', 'That is only “staying thin twice”. The book can also become normal or deep in between and come back.') },
          { value: BOOK[0][0], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: BOOK_TT[1], message: L('Das ist nur der Weg über normal.', 'That is only the path via normal.') },
          { value: clean(BOOK_TT[0] + BOOK_TT[1]), message: L('Der Weg über tief fehlt noch.', 'The path via deep is still missing.') }
        ]),
        explain: L(T`<p>Drei Wege: \(${dotTex(BOOK[0], col(BOOK, 0))} = ${plusTex(BOOK_TT)} = ${tex(BOOK2[0][0])}\).</p>`,
          T`<p>Three paths: \(${dotTex(BOOK[0], col(BOOK, 0))} = ${plusTex(BOOK_TT)} = ${tex(BOOK2[0][0])}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Angenommen, echte Orderbuchdaten zeigen: Ist das Buch schon fünf Minuten dünn, bleibt es mit 80 % dünn; ist es gerade erst dünn geworden, nur mit 40 %. Was folgt daraus für unser Modell mit den Zuständen dünn, normal, tief?</p>',
          '<p>Suppose real order-book data show: if the book has been thin for five minutes already, it stays thin with 80%; if it has only just become thin, with only 40%. What follows for our model with the states thin, normal, deep?</p>'),
        options: [
          { value: 'state', label: L('Die Markov-Eigenschaft gilt für diese Zustände nicht – die bisherige Dauer gehört in den Zustand', 'The Markov property fails for these states – the time spent so far belongs in the state') },
          { value: 'rows', label: L('Kein Problem, solange jede Zeile 1 ergibt', 'No problem, as long as every row adds up to 1'), why: L('Die Zeilensumme sagt nichts darüber, ob die Vergangenheit zählt. Hier hängt die Zukunft von der Dauer ab – die kennt der Zustand „dünn“ nicht.', 'The row sum says nothing about whether the past matters. Here the future depends on the duration – which the state “thin” does not know.') },
          { value: 'avg', label: L('Man setzt einfach P₁₁ auf einen Mittelwert, etwa 0,6', 'Simply set P₁₁ to an average such as 0.6'), why: L('Ein Mittelwert versteckt das Gedächtnis: 0,6 ist direkt nach dem Wechsel zu hoch (echt 0,4) und nach fünf Minuten zu niedrig (echt 0,8).', 'An average hides the memory: 0.6 is too high right after the switch (really 0.4) and too low after five minutes (really 0.8).') }
        ],
        answer: 'state',
        explain: L('<p>Ein Modell ist nur so gut wie seine Zustände. Es hilft derselbe Trick wie beim Momentum-Kurs: Zustände wie „dünn seit 1 Minute“, „dünn seit 2 Minuten“, … – dann gilt die Markov-Eigenschaft wieder. Prüfen kann man das, indem man die gezählten Übergänge zusätzlich nach der Vorgeschichte aufteilt.</p>',
          '<p>A model is only as good as its states. The same trick as with the momentum price helps: states such as “thin for 1 minute”, “thin for 2 minutes”, … – then the Markov property holds again. You can check this by splitting the counted transitions further by what happened before.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Spread-Modell: Ist der Spread eng, bleibt er mit 75 % eng (ein Schritt = eine Minute). An einem Handelstag mit 480 Minuten ist der Spread 360 Minuten lang eng. Wie viele enge Phasen gab es etwa?</p>',
          '<p>A spread model: if the spread is narrow, it stays narrow with 75% (one step = one minute). On a trading day of 480 minutes the spread is narrow for 360 minutes. About how many narrow phases were there?</p>'),
        answer: 90,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: 270, message: L('So viele enge Minuten gehen in eine weitere enge Minute über. Eine Phase endet, wenn der Spread weit wird.', 'That many narrow minutes are followed by another narrow minute. A phase ends when the spread becomes wide.') },
          { value: 4, message: L('Das ist die mittlere Länge einer Phase in Minuten.', 'That is the mean length of a phase in minutes.') },
          { value: 120, message: L('Gezählt werden nur die engen Minuten, nicht alle 480.', 'Count only the narrow minutes, not all 480.') }
        ],
        explain: L(T`<p>Jede Minute endet eine enge Phase mit \(1 - ${tex(0.75)} = ${tex(0.25)}\): \(360 \cdot ${tex(0.25)} = 90\) Phasen, im Mittel je \(\tfrac{360}{90} = 4\) Minuten lang – passend zu \(\tfrac{1}{1 - ${tex(0.75)}} = 4\).</p>`,
          T`<p>Every minute a narrow phase ends with \(1 - ${tex(0.75)} = ${tex(0.25)}\): \(360 \cdot ${tex(0.25)} = 90\) phases, each \(\tfrac{360}{90} = 4\) minutes long on average – matching \(\tfrac{1}{1 - ${tex(0.75)}} = 4\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Simulation eines anderen Orderbuchs über 2000 Minuten: Das Buch war 600 Minuten lang tief, verteilt auf 150 tiefe Phasen. Schätze die Wahrscheinlichkeit, dass ein tiefes Buch in der nächsten Minute tief bleibt.</p>',
          '<p>A simulation of another order book over 2000 minutes: the book was deep for 600 minutes, spread over 150 deep phases. Estimate the probability that a deep book stays deep in the next minute.</p>'),
        answer: clean(1 - 150 / 600),
        mistakes: [
          { value: 150 / 600, message: L('Das ist die Chance, dass die Phase endet.', 'That is the chance that the phase ends.') },
          { value: 4, message: L('Das ist die mittlere Phasenlänge in Minuten.', 'That is the mean phase length in minutes.') },
          { value: 600 / 2000, message: L('Das ist der Anteil der Zeit im Zustand tief.', 'That is the share of time spent deep.') }
        ],
        explain: L(T`<p>Mittlere Phasenlänge \(\tfrac{600}{150} = 4\) Minuten \(= \tfrac{1}{1 - P_{33}}\). Also \(1 - P_{33} = \tfrac{150}{600} = ${tex(0.25)}\) und \(P_{33} = ${tex(0.75)}\). So schätzt man die „Klebrigkeit“ eines Zustands aus Daten.</p>`,
          T`<p>Mean phase length \(\tfrac{600}{150} = 4\) minutes \(= \tfrac{1}{1 - P_{33}}\). So \(1 - P_{33} = \tfrac{150}{600} = ${tex(0.25)}\) and \(P_{33} = ${tex(0.75)}\). This is how you estimate the “stickiness” of a state from data.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // n positive multiples of 1/unit that add up to 1: a random probability vector without zeros.
  function randomProb(rng, n, unit) {
    const cuts = new Set();
    while (cuts.size < n - 1) cuts.add(rng.int(1, unit - 1));
    const edges = [0].concat(Array.from(cuts).sort((a, b) => a - b), [unit]);
    return edges.slice(1).map((e, i) => clean((e - edges[i]) / unit));
  }
  // A random stochastic matrix; drawn again if all rows agree, since such a chain forgets its state at once.
  function randomStochastic(rng, n, unit) {
    let M;
    do {
      M = Array.from({ length: n }, () => randomProb(rng, n, unit));
    } while (M.every((row) => row.join() === M[0].join()));
    return M;
  }
  const two = (a, b) => [[clean(1 - a), a], [b, clean(1 - b)]];
  // The given value would be accepted as the answer.
  const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));
  const CTX3 = [BOOK_STATES, INV_STATES, SPREAD_STATES];
  const CTX2 = [MARKET, TRADE_STATES, SPREAD2];
  const chainIntro = (labels) => L('<p>Eine Markov-Kette mit den Zuständen ' + labels.join(', ') + ' hat diese Übergangsmatrix (Zeile = jetzt, Spalte = nächster Schritt):</p>',
    '<p>A Markov chain with the states ' + labels.join(', ') + ' has this transition matrix (row = now, column = next step):</p>');
  const condTex = (a, b, n1, n0) => T`P(X_{${n1}} = ${txt(a)} \mid X_{${n0}} = ${txt(b)})`;

  // Difficulty 1: read a transition probability in conditional notation.
  function entryNotation(rng) {
    const labels = rng.pick(CTX3);
    const M = randomStochastic(rng, 3, 10);
    const i = rng.int(0, 2);
    let j = rng.int(0, 2);
    if (j === i && rng.bernoulli(0.6)) j = (i + rng.int(1, 2)) % 3;
    const answer = M[i][j];
    return {
      prompt: chainIntro(labels) + matTable(M, labels) + L(T`<p>Wie groß ist \(${condTex(labels[j], labels[i], 'n+1', 'n')}\)?</p>`, T`<p>What is \(${condTex(labels[j], labels[i], 'n+1', 'n')}\)?</p>`),
      answer,
      hints: [L(T`Die Bedingung \(X_n\) wählt die Zeile, \(X_{n+1}\) die Spalte.`, T`The condition \(X_n\) picks the row, \(X_{n+1}\) the column.`)],
      solution: L(T`Zeile „${labels[i]}“ (jetzt), Spalte „${labels[j]}“ (nächster Schritt): \(P_{${i + 1}${j + 1}} = ${tex(answer)}\).`, T`Row “${labels[i]}” (now), column “${labels[j]}” (next step): \(P_{${i + 1}${j + 1}} = ${tex(answer)}\).`),
      mistakes: i === j ? [] : distinct(answer, [{ value: M[j][i], message: L('Das ist der umgekehrte Übergang. Die Bedingung (nach dem Strich) wählt die Zeile.', 'That is the reverse move. The condition (after the bar) picks the row.') }])
    };
  }

  // Difficulty 1: probability of a two-step path.
  function pathTwo(rng) {
    const n = rng.pick([2, 3]);
    const labels = n === 2 ? rng.pick(CTX2) : rng.pick(CTX3);
    const M = randomStochastic(rng, n, 10);
    const i = rng.int(0, n - 1);
    const k = rng.int(0, n - 1);
    const j = rng.int(0, n - 1);
    const answer = clean(M[i][k] * M[k][j]);
    return {
      prompt: chainIntro(labels) + matTable(M, labels) + L(T`<p>Es gilt \(X_0 = ${txt(labels[i])}\). Wie wahrscheinlich ist der Verlauf \(X_1 = ${txt(labels[k])}\) und \(X_2 = ${txt(labels[j])}\)?</p>`,
        T`<p>We have \(X_0 = ${txt(labels[i])}\). How likely is the course \(X_1 = ${txt(labels[k])}\) and \(X_2 = ${txt(labels[j])}\)?</p>`),
      answer,
      hints: [L('Multipliziere die Übergangswahrscheinlichkeiten entlang des Weges.', 'Multiply the transition probabilities along the path.')],
      solution: L(T`Entlang des Weges ${labels[i]} → ${labels[k]} → ${labels[j]}: \(${tex(M[i][k])} \cdot ${tex(M[k][j])} = ${tex(answer)}\).`, T`Along the path ${labels[i]} → ${labels[k]} → ${labels[j]}: \(${tex(M[i][k])} \cdot ${tex(M[k][j])} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: clean(M[i][k] + M[k][j]), message: L('Entlang eines Weges wird multipliziert, nicht addiert.', 'Along a path you multiply, not add.') },
        { value: M[k][j], message: L('Das ist nur der zweite Schritt.', 'That is only the second step.') },
        { value: M[i][k], message: L('Das ist nur der erste Schritt.', 'That is only the first step.') }
      ])
    };
  }

  // Difficulty 1: mean phase length 1 / (1 - P_ii).
  function phaseLength(rng) {
    const p = rng.pick([0.5, 0.6, 0.75, 0.8, 0.9]);
    const s = rng.pick([HECTIC, THIN, L('weit', 'wide'), DEEP]);
    const answer = clean(1 / (1 - p));
    return {
      prompt: L('<p>Eine Markov-Kette bleibt im Zustand „' + s + '“ jeweils mit Wahrscheinlichkeit ' + num(p, 2) + '. Ein Schritt dauert eine Minute. Wie lange dauert eine Phase im Zustand „' + s + '“ im Mittel?</p>',
        '<p>A Markov chain stays in the state “' + s + '” with probability ' + num(p, 2) + ' at each step. One step takes one minute. How long does a phase in the state “' + s + '” last on average?</p>'),
      answer,
      unit: MINUTES,
      percentHint: false,
      hints: [L('Von 1000 Minuten im Zustand beenden wie viele eine Phase?', 'Of 1000 minutes in the state, how many end a phase?')],
      solution: L(T`Pro Minute endet die Phase mit \(1 - ${tex(p)} = ${tex(1 - p)}\); mittlere Länge \(\tfrac{1}{${tex(1 - p)}} = ${tex(answer)}\) Minuten.`, T`Each minute the phase ends with \(1 - ${tex(p)} = ${tex(1 - p)}\); mean length \(\tfrac{1}{${tex(1 - p)}} = ${tex(answer)}\) minutes.`),
      mistakes: distinct(answer, [
        { value: 1 / p, message: L('Im Nenner steht die Chance, die Phase zu beenden, nicht die zu bleiben.', 'The denominator is the chance of ending the phase, not of staying.') },
        { value: clean(1 - p), message: L('Das ist die Chance, die Phase zu beenden – keine Dauer.', 'That is the chance of ending the phase – not a duration.') },
        { value: clean(p / (1 - p)), message: L('Die erste Minute gehört zur Phase dazu.', 'The first minute belongs to the phase too.') }
      ])
    };
  }

  // Difficulty 1: estimate a transition probability from a table of counts.
  function countsToEntry(rng) {
    const labels = rng.pick(CTX3);
    const C = Array.from({ length: 3 }, () => [rng.int(2, 30), rng.int(2, 30), rng.int(2, 30)]);
    const i = rng.int(0, 2);
    const j = rng.int(0, 2);
    const rowSum = sum(C[i]);
    const answer = C[i][j] / rowSum;
    return {
      prompt: L('<p>Die Tabelle zählt, wie oft auf einen Zustand (Zeile) welcher folgte (Spalte):</p>', '<p>The table counts how often each state (row) was followed by each state (column):</p>') +
        matTable(C, labels, { digits: 0 }) +
        L(T`<p>Schätze \(${condTex(labels[j], labels[i], 'n+1', 'n')}\).</p>`, T`<p>Estimate \(${condTex(labels[j], labels[i], 'n+1', 'n')}\).</p>`),
      answer,
      hints: [L('Die Bedingung „jetzt ' + labels[i] + '“ schränkt auf eine Zeile ein.', 'The condition “' + labels[i] + ' now” narrows things down to one row.')],
      solution: L(T`Zeile „${labels[i]}“: \(${plusTex(C[i])} = ${rowSum}\) Übergänge, davon ${C[i][j]} nach „${labels[j]}“: \(\tfrac{${C[i][j]}}{${rowSum}} ${approx(answer)} ${tex(answer, 4)}\).`,
        T`Row “${labels[i]}”: \(${plusTex(C[i])} = ${rowSum}\) transitions, ${C[i][j]} of them to “${labels[j]}”: \(\tfrac{${C[i][j]}}{${rowSum}} ${approx(answer)} ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: C[i][j] / sum(col(C, j)), message: L('Du hast durch die Spaltensumme geteilt. Die Bedingung wählt die Zeile.', 'You divided by the column sum. The condition picks the row.') },
        { value: C[i][j] / sum(C.map(sum)), message: L('Das ist der Anteil an allen Übergängen. Gezählt wird nur in der Zeile „' + labels[i] + '“.', 'That is the share of all transitions. Count only in the row “' + labels[i] + '”.') }
      ])
    };
  }

  // Difficulty 2: a two-step probability with three states.
  function twoStep3(rng) {
    const labels = rng.pick(CTX3);
    const M = randomStochastic(rng, 3, 10);
    const i = rng.int(0, 2);
    const j = rng.int(0, 2);
    const paths = viaPaths(M, i, j);
    const answer = sum(paths);
    return {
      prompt: chainIntro(labels) + matTable(M, labels) + L(T`<p>Wie groß ist \(${condTex(labels[j], labels[i], 2, 0)}\)?</p>`, T`<p>What is \(${condTex(labels[j], labels[i], 2, 0)}\)?</p>`),
      answer,
      hints: [L('Summiere über alle drei Zwischenzustände: Zeile „' + labels[i] + '“ mal Spalte „' + labels[j] + '“.', 'Sum over all three intermediate states: row “' + labels[i] + '” times column “' + labels[j] + '”.')],
      solution: L(T`\((P^2)_{${i + 1}${j + 1}} = ${dotTex(M[i], col(M, j))} = ${plusTex(paths)} = ${tex(answer)}\).`, T`\((P^2)_{${i + 1}${j + 1}} = ${dotTex(M[i], col(M, j))} = ${plusTex(paths)} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: M[i][j], message: L('Das ist die Wahrscheinlichkeit nach einem Schritt.', 'That is the probability after one step.') },
        { value: clean(M[i][j] * M[i][j]), message: L('Einen Eintrag zu quadrieren passt zu keinem Weg. Summiere über alle Zwischenzustände.', 'Squaring an entry matches no path. Sum over all intermediate states.') },
        { value: dot(M[i], M[j]), message: L('Zeile mal Zeile – gebraucht wird Zeile mal Spalte.', 'Row times row – you need row times column.') },
        ...paths.map((v, k) => ({ value: v, message: L('Das ist nur der Weg über „' + labels[k] + '“.', 'That is only the path via “' + labels[k] + '”.') }))
      ])
    };
  }

  // Difficulty 2: a phase ends within the next k steps (path probability plus complement).
  function leaveWithin(rng) {
    const p = rng.pick([0.5, 0.6, 0.7, 0.8, 0.9]);
    const k = rng.pick([2, 3, 4]);
    const s = rng.pick([THIN, HECTIC, DEEP]);
    const stay = clean(p ** k);
    const answer = clean(1 - stay);
    return {
      prompt: L('<p>Eine Markov-Kette ist jetzt im Zustand „' + s + '“ und bleibt dort in jedem Schritt mit Wahrscheinlichkeit ' + num(p, 2) + '. Wie wahrscheinlich endet diese Phase innerhalb der nächsten ' + k + ' Schritte?</p>',
        '<p>A Markov chain is in the state “' + s + '” now and stays there at each step with probability ' + num(p, 2) + '. How likely is it that this phase ends within the next ' + k + ' steps?</p>'),
      answer,
      hints: [
        L('Gegenereignis: Die Kette bleibt alle ' + k + ' Schritte im Zustand.', 'Complement: the chain stays in the state for all ' + k + ' steps.'),
        L('Bleiben über ' + k + ' Schritte ist ein Weg aus ' + k + ' Schleifen: multiplizieren.', 'Staying for ' + k + ' steps is a path of ' + k + ' loops: multiply.')
      ],
      solution: L(T`Die Phase hält alle ${k} Schritte mit \(${tex(p)}^{${k}} ${approx(stay)} ${tex(stay, 4)}\). Gegenereignis: \(1 - ${tex(stay, 4)} ${approx(answer)} ${tex(answer, 4)}\).`,
        T`The phase lasts all ${k} steps with \(${tex(p)}^{${k}} ${approx(stay)} ${tex(stay, 4)}\). Complement: \(1 - ${tex(stay, 4)} ${approx(answer)} ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: stay, message: L('Das ist die Wahrscheinlichkeit, dass die Phase alle Schritte hält.', 'That is the probability that the phase lasts all the steps.') },
        { value: clean(k * (1 - p)), message: L('Die Chancen für die einzelnen Schritte darf man nicht einfach addieren. Rechne über das Gegenereignis.', 'You must not simply add the chances of the single steps. Work via the complement.') },
        { value: clean(1 - p), message: L('Das gilt nur für einen einzigen Schritt.', 'That only holds for a single step.') }
      ])
    };
  }

  // Difficulty 2: estimate a transition probability from a short sequence of trades.
  function sequenceEstimate(rng) {
    let seq;
    let C;
    let s;
    let t;
    do {
      const a = rng.pick([0.6, 0.7, 0.8]);
      const b = rng.pick([0.5, 0.6, 0.7]);
      const n = rng.int(12, 16);
      seq = [rng.int(0, 1)];
      while (seq.length < n) {
        const cur = seq[seq.length - 1];
        seq.push(rng.bernoulli(cur === 0 ? a : b) ? cur : 1 - cur);
      }
      C = transCounts(seq, 2);
      s = rng.int(0, 1);
      t = rng.int(0, 1);
    } while (sum(C[s]) < 3 || C[s][t] < 1 || C[s][t] === sum(C[s])); // an estimate of 1 would read as certainty
    const succ = sum(C[s]);
    const occ = seq.filter((x) => x === s).length;
    const answer = C[s][t] / succ;
    const name = TRADE_STATES[s];
    const target = TRADE_STATES[t];
    return {
      prompt: L('<p>Die letzten ' + seq.length + ' Trades (K = Kauf, V = Verkauf), von links nach rechts:</p>', '<p>The last ' + seq.length + ' trades (B = buy, S = sell), from left to right:</p>') +
        '<p><code>' + seq.map((x) => TRADE_LETTERS[x]).join(' ') + '</code></p>' +
        L('<p>Schätze die Wahrscheinlichkeit, dass auf einen ' + name + ' als Nächstes ein ' + target + ' folgt.</p>', '<p>Estimate the probability that a ' + name + ' is followed next by a ' + target + '.</p>'),
      answer,
      hints: [
        L('Zähle die Paare „' + TRADE_LETTERS[s] + ' ' + TRADE_LETTERS[t] + '“ direkt hintereinander.', 'Count the pairs “' + TRADE_LETTERS[s] + ' ' + TRADE_LETTERS[t] + '” directly after each other.'),
        L('Teile durch die Anzahl der ' + name + '-Trades, die einen Nachfolger haben.', 'Divide by the number of ' + name + ' trades that have a successor.')
      ],
      solution: L(T`${occ} ${name}-Trades, davon ${succ} mit Nachfolger; ${C[s][t]}-mal folgt ein ${target}: \(\tfrac{${C[s][t]}}{${succ}} ${approx(answer)} ${tex(answer, 4)}\).`,
        T`${occ} ${name} trades, ${succ} of them with a successor; ${C[s][t]} times a ${target} follows: \(\tfrac{${C[s][t]}}{${succ}} ${approx(answer)} ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: C[s][t] / occ, message: L('Der letzte Trade hat keinen Nachfolger – er zählt im Nenner nicht mit.', 'The last trade has no successor – it does not count in the denominator.') },
        { value: C[s][t] / (seq.length - 1), message: L('Das ist der Anteil an allen Paaren. Gezählt wird nur unter den Paaren, die mit einem ' + name + ' beginnen.', 'That is the share of all pairs. Count only among the pairs that start with a ' + name + '.') }
      ])
    };
  }

  // Difficulty 2: one step from an uncertain start (three states).
  function oneStepMixed(rng) {
    let M, p, j, next, answer;
    do { // drawn again when the answer could be copied from p0
      M = randomStochastic(rng, 3, 10);
      p = randomProb(rng, 3, 10);
      j = rng.int(0, 2);
      next = vecMat(p, M);
      answer = next[j];
    } while (repeats(answer, p));
    const top = p.indexOf(Math.max(...p));
    return {
      prompt: L('<p>Ein Orderbuch wechselt jede Minute nach dieser Matrix:</p>', '<p>An order book changes every minute according to this matrix:</p>') + matTable(M, BOOK_STATES) +
        L(T`<p>Jetzt ist es mit den Wahrscheinlichkeiten \(p_0 = ${vec(p)}\) dünn, normal oder tief. Wie groß ist \(P(X_1 = ${txt(BOOK_STATES[j])})\)?</p>`,
          T`<p>Right now it is thin, normal or deep with probabilities \(p_0 = ${vec(p)}\). What is \(P(X_1 = ${txt(BOOK_STATES[j])})\)?</p>`),
      answer,
      hints: [L(T`\(p_0\) mal die Spalte „${BOOK_STATES[j]}“.`, T`\(p_0\) times the column “${BOOK_STATES[j]}”.`)],
      solution: T`\(${dotTex(p, col(M, j))} = ${tex(answer)}\); \(p_1 = ${vec(next)}\).`,
      mistakes: distinct(answer, [
        { value: dot(p, M[j]), message: L('Du hast die Zeile genommen. Für eine Komponente von p₀P läuft p₀ die Spalte entlang.', 'You used the row. For a component of p₀P, p₀ runs down the column.') },
        { value: p[j], message: L('Das ist der Wert vor dem Schritt.', 'That is the value before the step.') },
        { value: M[top][j], message: L('Das gilt nur, wenn das Buch sicher im wahrscheinlichsten Zustand startet. Gewichte alle Zeilen mit p₀.', 'That only holds if the book certainly starts in the most likely state. Weight all rows with p₀.') }
      ])
    };
  }

  // Difficulty 2: number of phases from the minutes spent in a state.
  function phasesCount(rng) {
    const p = rng.pick([0.5, 0.6, 0.75, 0.8, 0.9]);
    const N = 20 * rng.int(6, 22);
    const total = N + 20 * rng.int(4, 12);
    const answer = Math.round(N * (1 - p));
    const s = rng.pick([HECTIC, THIN, DEEP]);
    return {
      prompt: L('<p>Ein Zustand „' + s + '“ bleibt in jeder Minute mit Wahrscheinlichkeit ' + num(p, 2) + ' erhalten. In ' + total + ' beobachteten Minuten war die Kette ' + N + ' Minuten lang im Zustand „' + s + '“. Wie viele Phasen im Zustand „' + s + '“ gab es etwa?</p>',
        '<p>A state “' + s + '” persists each minute with probability ' + num(p, 2) + '. In ' + total + ' observed minutes the chain spent ' + N + ' minutes in the state “' + s + '”. About how many phases in the state “' + s + '” were there?</p>'),
      answer,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      hints: [L('Jede Phase endet genau einmal: in einer Minute, nach der die Kette den Zustand verlässt.', 'Every phase ends exactly once: in a minute after which the chain leaves the state.')],
      solution: L(T`Pro Minute endet eine Phase mit \(1 - ${tex(p)} = ${tex(1 - p)}\): \(${N} \cdot ${tex(1 - p)} = ${answer}\) Phasen, im Mittel je \(${tex(N / answer, 2)}\) Minuten lang.`,
        T`Each minute a phase ends with \(1 - ${tex(p)} = ${tex(1 - p)}\): \(${N} \cdot ${tex(1 - p)} = ${answer}\) phases, each \(${tex(N / answer, 2)}\) minutes long on average.`),
      mistakes: distinct(answer, [
        { value: Math.round(N * p), message: L('So viele Minuten gehen im selben Zustand weiter. Eine Phase endet beim Verlassen.', 'That many minutes continue in the same state. A phase ends when the chain leaves.') },
        { value: Math.round(total * (1 - p)), message: L('Gezählt werden nur die Minuten im Zustand „' + s + '“.', 'Count only the minutes in the state “' + s + '”.') },
        { value: clean(1 / (1 - p)), message: L('Das ist die mittlere Länge einer Phase, nicht ihre Anzahl.', 'That is the mean length of a phase, not their number.') }
      ])
    };
  }

  // Difficulty 3: two steps from an uncertain start (two states).
  function twoStepMixed(rng) {
    const labels = rng.pick(CTX2);
    let M, p0, j, p1, p2;
    do { // drawn again when the answer could be copied from p0 (a stationary start changes nothing)
      M = two(rng.pick([0.1, 0.2, 0.3, 0.4]), rng.pick([0.2, 0.3, 0.4, 0.5]));
      const q = rng.pick([0.2, 0.3, 0.4, 0.6, 0.7, 0.8]);
      p0 = [q, clean(1 - q)];
      j = rng.int(0, 1);
      p1 = vecMat(p0, M);
      p2 = vecMat(p1, M);
    } while (repeats(p2[j], p0));
    const M2 = matMul(M, M);
    const answer = p2[j];
    return {
      prompt: L(T`<p>Eine Kette mit den Zuständen ${labels[0]} (1) und ${labels[1]} (2) hat \(P = ${mat(M)}\). Startverteilung: \(p_0 = ${vec(p0)}\). Wie groß ist \(P(X_2 = ${txt(labels[j])})\)?</p>`,
        T`<p>A chain with the states ${labels[0]} (1) and ${labels[1]} (2) has \(P = ${mat(M)}\). Start distribution: \(p_0 = ${vec(p0)}\). What is \(P(X_2 = ${txt(labels[j])})\)?</p>`),
      answer,
      hints: [
        L(T`Erst \(p_1 = p_0 P\).`, T`First \(p_1 = p_0 P\).`),
        L(T`Dann \(p_1\) mal Spalte ${j + 1} von \(P\).`, T`Then \(p_1\) times column ${j + 1} of \(P\).`)
      ],
      solution: L(T`\(p_1 = ${vec(p1)}\), dann \(${dotTex(p1, col(M, j))} = ${tex(answer)}\).`, T`\(p_1 = ${vec(p1)}\), then \(${dotTex(p1, col(M, j))} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: p1[j], message: L('Das ist der Wert nach einem Schritt.', 'That is the value after one step.') },
        { value: M2[0][j], message: L('Das gilt nur für einen sicheren Start in Zustand 1.', 'That only holds for a certain start in state 1.') },
        { value: M2[1][j], message: L('Das gilt nur für einen sicheren Start in Zustand 2.', 'That only holds for a certain start in state 2.') },
        { value: p0[j], message: L('Das ist der Startwert.', 'That is the start value.') }
      ])
    };
  }

  // Difficulty 3: expected spread one or two minutes ahead, given the current state of the book.
  function spreadForecast(rng) {
    const M = randomStochastic(rng, 3, 10);
    const s = [rng.int(3, 5), 2, 1];
    const i = rng.int(0, 2);
    const steps = rng.pick([1, 2]);
    const row = steps === 1 ? M[i] : vecMat(M[i], M);
    const answer = dot(row, s);
    const oneStep = dot(M[i], s);
    return {
      prompt: L('<p>Ein Orderbuch wechselt jede Minute nach dieser Matrix:</p>', '<p>An order book changes every minute according to this matrix:</p>') + matTable(M, BOOK_STATES) +
        L('<p>Der Spread beträgt dünn ' + s[0] + ' Ticks, normal 2 Ticks, tief 1 Tick. Das Buch ist jetzt <strong>' + BOOK_STATES[i] + '</strong>. Welchen Spread erwartest du ' + (steps === 1 ? 'in einer Minute' : 'in <strong>zwei</strong> Minuten') + ' im Mittel?</p>',
          '<p>The spread is ' + s[0] + ' ticks when thin, 2 ticks when normal and 1 tick when deep. The book is <strong>' + BOOK_STATES[i] + '</strong> now. What spread do you expect on average ' + (steps === 1 ? 'in one minute' : 'in <strong>two</strong> minutes') + '?</p>'),
      answer,
      unit: TICKS,
      percentHint: false,
      hints: steps === 1
        ? [L('Gewichte die Spreads mit der Zeile „' + BOOK_STATES[i] + '“.', 'Weight the spreads with the row “' + BOOK_STATES[i] + '”.')]
        : [L('Berechne zuerst die Verteilung nach zwei Minuten: Zeile „' + BOOK_STATES[i] + '“ von P².', 'First compute the distribution after two minutes: row “' + BOOK_STATES[i] + '” of P².'), L('Gewichte die Spreads dann mit dieser Verteilung.', 'Then weight the spreads with this distribution.')],
      solution: steps === 1
        ? L(T`Zeile „${BOOK_STATES[i]}“ als Gewichte: \(${dotTex(M[i], s)} = ${tex(answer)}\) Ticks.`, T`Row “${BOOK_STATES[i]}” as weights: \(${dotTex(M[i], s)} = ${tex(answer)}\) ticks.`)
        : L(T`Verteilung nach zwei Minuten: \(${vec(row)}\). Gewichtet: \(${dotTex(row, s)} = ${tex(answer)}\) Ticks.`, T`Distribution after two minutes: \(${vec(row)}\). Weighted: \(${dotTex(row, s)} = ${tex(answer)}\) ticks.`),
      mistakes: distinct(answer, [
        { value: s[i], message: L('Das ist der Spread jetzt.', 'That is the spread now.') },
        { value: clean(sum(s) / 3), message: L('Das gewichtet alle Zustände gleich.', 'That weights all states equally.') },
        { value: oneStep, message: L('Das ist der Mittelwert nach einer Minute.', 'That is the average after one minute.') },
        { value: dot(col(M, i), s), message: L('Du hast mit einer Spalte gewichtet. Wohin es vom jetzigen Zustand geht, steht in der Zeile.', 'You weighted with a column. Where the book goes from the current state is in the row.') }
      ])
    };
  }

  // Difficulty 3: a three-step probability with two states.
  function threeStep2(rng) {
    const labels = rng.pick(CTX2);
    const M = two(rng.pick([0.1, 0.2, 0.3, 0.4]), rng.pick([0.2, 0.3, 0.4, 0.5]));
    const i = rng.int(0, 1);
    const j = rng.int(0, 1);
    const M2 = matMul(M, M);
    const M3 = matMul(M2, M);
    const answer = M3[i][j];
    return {
      prompt: L(T`<p>Eine Kette mit den Zuständen ${labels[0]} (1) und ${labels[1]} (2) hat \(P = ${mat(M)}\). Wie groß ist \(${condTex(labels[j], labels[i], 3, 0)}\)?</p>`,
        T`<p>A chain with the states ${labels[0]} (1) and ${labels[1]} (2) has \(P = ${mat(M)}\). What is \(${condTex(labels[j], labels[i], 3, 0)}\)?</p>`),
      answer,
      hints: [
        L(T`Berechne zuerst Zeile ${i + 1} von \(P^2\).`, T`First compute row ${i + 1} of \(P^2\).`),
        L(T`Dann \((P^3)_{${i + 1}${j + 1}}\) = Zeile ${i + 1} von \(P^2\) mal Spalte ${j + 1} von \(P\).`, T`Then \((P^3)_{${i + 1}${j + 1}}\) = row ${i + 1} of \(P^2\) times column ${j + 1} of \(P\).`)
      ],
      solution: L(T`Zeile ${i + 1} von \(P^2\): \(${vec(M2[i])}\). Dann \(${dotTex(M2[i], col(M, j))} = ${tex(answer)}\).`, T`Row ${i + 1} of \(P^2\): \(${vec(M2[i])}\). Then \(${dotTex(M2[i], col(M, j))} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: M[i][j], message: L('Das ist der Wert nach einem Schritt.', 'That is the value after one step.') },
        { value: M2[i][j], message: L('Das ist der Wert nach zwei Schritten.', 'That is the value after two steps.') },
        { value: clean(M[i][j] ** 3), message: L('Einen Eintrag hoch 3 zu nehmen passt nur zu einem einzigen Weg.', 'Cubing an entry only matches a single path.') }
      ])
    };
  }

  // Difficulty 3: work backwards from simulated minutes and phases to P_ii.
  function phasesBackwards(rng) {
    const p = rng.pick([0.5, 0.6, 0.75, 0.8, 0.9]);
    const K = 2 * rng.int(10, 60);
    const N = Math.round(K / (1 - p));
    const total = 3000;
    const s = rng.pick([THIN, DEEP, HECTIC]);
    const len = clean(N / K);
    return {
      prompt: L('<p>In einer Simulation über ' + total + ' Minuten war die Kette ' + N + ' Minuten lang im Zustand „' + s + '“, verteilt auf ' + K + ' Phasen. Schätze die Wahrscheinlichkeit, im Zustand „' + s + '“ von einer Minute zur nächsten zu bleiben.</p>',
        '<p>In a simulation over ' + total + ' minutes the chain spent ' + N + ' minutes in the state “' + s + '”, spread over ' + K + ' phases. Estimate the probability of staying in the state “' + s + '” from one minute to the next.</p>'),
      answer: p,
      hints: [
        L('Mittlere Phasenlänge = Minuten geteilt durch Phasen.', 'Mean phase length = minutes divided by phases.'),
        L(T`Mittlere Phasenlänge \(= \tfrac{1}{1 - P_{ii}}\). Löse nach \(P_{ii}\) auf.`, T`Mean phase length \(= \tfrac{1}{1 - P_{ii}}\). Solve for \(P_{ii}\).`)
      ],
      solution: L(T`Mittlere Länge \(\tfrac{${N}}{${K}} = ${tex(len)}\) Minuten \(= \tfrac{1}{1 - P_{ii}}\), also \(1 - P_{ii} = \tfrac{${K}}{${N}} = ${tex(1 - p)}\) und \(P_{ii} = ${tex(p)}\).`,
        T`Mean length \(\tfrac{${N}}{${K}} = ${tex(len)}\) minutes \(= \tfrac{1}{1 - P_{ii}}\), so \(1 - P_{ii} = \tfrac{${K}}{${N}} = ${tex(1 - p)}\) and \(P_{ii} = ${tex(p)}\).`),
      mistakes: distinct(p, [
        { value: clean(1 - p), message: L('Das ist die Chance, dass eine Phase endet.', 'That is the chance that a phase ends.') },
        { value: len, message: L('Das ist die mittlere Phasenlänge in Minuten, keine Wahrscheinlichkeit.', 'That is the mean phase length in minutes, not a probability.') },
        { value: N / total, message: L('Das ist der Anteil der Zeit im Zustand.', 'That is the share of time spent in the state.') }
      ])
    };
  }

  SL.registerPractice(AREA, 4, [
    { difficulty: 1, gen: entryNotation },
    { difficulty: 1, gen: pathTwo },
    { difficulty: 1, gen: phaseLength },
    { difficulty: 1, gen: countsToEntry },
    { difficulty: 2, gen: twoStep3 },
    { difficulty: 2, gen: leaveWithin },
    { difficulty: 2, gen: sequenceEstimate },
    { difficulty: 2, gen: oneStepMixed },
    { difficulty: 2, gen: phasesCount },
    { difficulty: 3, gen: twoStepMixed },
    { difficulty: 3, gen: spreadForecast },
    { difficulty: 3, gen: threeStep2 },
    { difficulty: 3, gen: phasesBackwards }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    const r2 = (x) => Math.round(x * 100) / 100;
    // A random order-book chain (thin, normal, deep) whose thin row is the one that matters.
    const randomBook = (rng) => {
      const a = rng.pick([0.4, 0.5, 0.6]);
      const c = rng.pick([0.05, 0.1, 0.2]);
      const d = rng.pick([0.1, 0.2, 0.3]);
      const e = rng.pick([0.1, 0.2]);
      const f = rng.pick([0, 0.1]);
      const g = rng.pick([0.5, 0.6, 0.7]);
      return [[a, r2(1 - a - c), c], [d, r2(1 - d - e), e], [f, r2(1 - f - g), g]];
    };
    const rowTex = (row) => L(T`(${row.map((x) => tex(x)).join(';\ ')})`, T`(${row.map((x) => tex(x)).join(',\ ')})`);
    const matTex = (P) => T`\begin{pmatrix}${P.map((row) => row.map((x) => tex(x)).join(' & ')).join(T` \\ `)}\end{pmatrix}`;

    // Direct application: how long does a thin phase last?
    const mmThinPhase = (rng) => {
      const p = rng.pick([0.4, 0.5, 0.6, 0.7, 0.75, 0.8]);
      const answer = 1 / (1 - p);
      return {
        prompt: L(T`<p>Das Orderbuch ist gerade dünn geworden, der Spread ist weit. Im Markov-Modell bleibt ein dünnes Buch jede Minute mit Wahrscheinlichkeit \(${tex(p)}\) dünn. Wie viele Minuten dauert eine dünne Phase im Mittel?</p>`,
          T`<p>The order book has just become thin, and the spread is wide. In the Markov model a thin book stays thin each minute with probability \(${tex(p)}\). How many minutes does a thin phase last on average?</p>`),
        answer,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        hints: [
          L(T`Stell dir 1000 dünne Minuten vor. Nach wie vielen endet die Phase?`, T`Picture 1000 thin minutes. After how many of them does the phase end?`),
          L(T`Jede Phase endet genau einmal: mittlere Dauer \(1/(1 - ${tex(p)})\).`, T`Each phase ends exactly once: mean length \(1/(1 - ${tex(p)})\).`)
        ],
        solution: L(T`Von 1000 dünnen Minuten enden \(${tex(1000 * (1 - p))}\) eine Phase, also im Mittel \(1/(1 - ${tex(p)}) \approx ${tex(answer, 3)}\) Minuten pro Phase.`,
          T`Of 1000 thin minutes, \(${tex(1000 * (1 - p))}\) end a phase, so on average \(1/(1 - ${tex(p)}) \approx ${tex(answer, 3)}\) minutes per phase.`),
        mistakes: distinct(answer, [
          { value: 1 / p, message: L('Die Phase endet pro Minute mit Wahrscheinlichkeit ' + num(1 - p) + ', nicht ' + num(p) + '.', 'The phase ends with probability ' + num(1 - p) + ' per minute, not ' + num(p) + '.') },
          { value: p / (1 - p), message: L('Die erste dünne Minute zählt mit.', 'The first thin minute counts too.') }
        ])
      };
    };

    // Two steps: the expected spread in the next minute.
    const mmNextSpread = (rng) => {
      const P = randomBook(rng);
      const thinSpread = rng.pick([3, 4]);
      const spreads = [thinSpread, 2, 1];
      const row = P[0];
      const answer = row[0] * spreads[0] + row[1] * spreads[1] + row[2] * spreads[2];
      return {
        prompt: L(T`<p>Das Orderbuch ist jede Minute dünn, normal oder tief, mit dem Spread ${thinSpread}, 2 oder 1 Tick. Vereinfacht ist das eine Markov-Kette; von „dünn“ aus geht es mit \(${rowTex(row)}\) nach dünn, normal, tief. Das Buch ist jetzt dünn. Welchen Spread erwartest du in der nächsten Minute?</p>`,
          T`<p>Each minute the order book is thin, normal or deep, with a spread of ${thinSpread}, 2 or 1 tick. Simplified, this is a Markov chain; from “thin” it moves to thin, normal, deep with \(${rowTex(row)}\). The book is thin now. What spread do you expect in the next minute?</p>`),
        answer,
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        hints: [
          L('Nur der Zustand jetzt zählt: Nimm die Zeile „dünn“.', 'Only the current state matters: take the row “thin”.'),
          L('Erwartungswert: jeden Spread mit seiner Wahrscheinlichkeit gewichten und addieren.', 'Expected value: weight each spread by its probability and add.')
        ],
        solution: L(T`\(${tex(row[0])} \cdot ${thinSpread} + ${tex(row[1])} \cdot 2 + ${tex(row[2])} \cdot 1 = ${tex(answer, 3)}\) Ticks – weniger als die ${thinSpread} Ticks von jetzt.`,
          T`\(${tex(row[0])} \cdot ${thinSpread} + ${tex(row[1])} \cdot 2 + ${tex(row[2])} \cdot 1 = ${tex(answer, 3)}\) ticks – less than the ${thinSpread} ticks now.`),
        mistakes: distinct(answer, [
          { value: thinSpread, message: L('Das ist der Spread jetzt. Das Buch kann in der nächsten Minute den Zustand wechseln.', 'That is the spread now. The book can change state in the next minute.') },
          { value: (thinSpread + 3) / 3, message: L('Die drei Spreads zählen nicht gleich: Gewichte sie mit der Zeile „dünn“.', 'The three spreads do not count equally: weight them with the row “thin”.') },
          { value: row[0] * thinSpread, message: L('Auch die Wechsel nach normal und tief tragen zum Erwartungswert bei.', 'The moves to normal and deep also add to the expected value.') }
        ])
      };
    };

    // Small decision: you only re-quote every two minutes – is the book still thin then?
    const mmThinInTwo = (rng) => {
      const P = randomBook(rng);
      const answer = P[0][0] * P[0][0] + P[0][1] * P[1][0] + P[0][2] * P[2][0];
      return {
        prompt: L(T`<p>Du stellst deine breite Quote nur alle zwei Minuten neu ein. Das Orderbuch (dünn, normal, tief) folgt im Modell der Übergangsmatrix \[P = ${matTex(P)}\] und ist jetzt dünn. Wie wahrscheinlich ist es beim nächsten Update noch dünn?</p>`,
          T`<p>You only reset your wide quote every two minutes. In the model, the order book (thin, normal, deep) follows the transition matrix \[P = ${matTex(P)}\] and is thin now. How likely is it to still be thin at your next update?</p>`),
        answer,
        hints: [
          L('Zwei Schritte: Summiere über alle Zwischenzustände dünn, normal, tief.', 'Two steps: sum over all intermediate states thin, normal, deep.'),
          L(T`\((P^2)_{11} = P_{11}P_{11} + P_{12}P_{21} + P_{13}P_{31}\).`, T`\((P^2)_{11} = P_{11}P_{11} + P_{12}P_{21} + P_{13}P_{31}\).`)
        ],
        solution: L(T`\(${tex(P[0][0])} \cdot ${tex(P[0][0])} + ${tex(P[0][1])} \cdot ${tex(P[1][0])} + ${tex(P[0][2])} \cdot ${tex(P[2][0])} = ${tex(answer, 4)}\). Die breite Quote passt beim nächsten Update also nur mit dieser Wahrscheinlichkeit noch.`,
          T`\(${tex(P[0][0])} \cdot ${tex(P[0][0])} + ${tex(P[0][1])} \cdot ${tex(P[1][0])} + ${tex(P[0][2])} \cdot ${tex(P[2][0])} = ${tex(answer, 4)}\). So the wide quote still fits at the next update only with this probability.`),
        mistakes: distinct(answer, [
          { value: P[0][0] * P[0][0], message: L('Das ist nur der Weg dünn → dünn → dünn. Das Buch kann auch über normal oder tief zurückkommen.', 'That is only the path thin → thin → thin. The book can also come back via normal or deep.') },
          { value: P[0][0], message: L('Das ist ein Schritt. Gefragt sind zwei Minuten.', 'That is one step. The question asks about two minutes.') }
        ])
      };
    };

    SL.registerBridge(AREA, 4, {
      title: L('Das Buch ist dünn – und in einer Minute?', 'The book is thin – and in a minute?'),
      summary: L('Eine Markov-Kette sagt dir aus dem jetzigen Zustand des Orderbuchs voraus, was in den nächsten Minuten wahrscheinlich ist – etwa welchen Spread du erwarten kannst.',
        'A Markov chain uses the current state of the order book to predict the next few minutes – such as the spread you can expect.'),
      situation: L(T`<p>Das Orderbuch ist gerade dünn, der Spread liegt bei 3 Ticks. Bei normalem Buch sind es 2 Ticks, bei tiefem 1 Tick. Du planst deine Quotes für die nächste Minute: Bleibt der Spread so weit, oder erholt sich das Buch bald?</p>`,
        T`<p>The order book is thin right now, and the spread is 3 ticks. When the book is normal it is 2 ticks, when it is deep 1 tick. You are planning your quotes for the next minute: will the spread stay this wide, or will the book soon recover?</p>`),
      contributes: L(T`<p>Vereinfacht ist der Zustand des Buchs eine Markov-Kette: Für die nächste Minute zählt nur der Zustand jetzt. Die Zeile „dünn“ der Übergangsmatrix ist \(${rowTex(BOOK[0])}\), also erwartest du \[${tex(BOOK[0][0])} \cdot 3 + ${tex(BOOK[0][1])} \cdot 2 + ${tex(BOOK[0][2])} \cdot 1 = ${tex(dot(BOOK[0], [3, 2, 1]))} \text{ Ticks}.\] Eine dünne Phase dauert im Mittel nur \(1/(1 - ${tex(BOOK[0][0])}) = ${tex(1 / (1 - BOOK[0][0]))}\) Minuten: Der weite Spread hält selten lange.</p>`,
        T`<p>Simplified, the state of the book is a Markov chain: for the next minute only the current state matters. The row “thin” of the transition matrix is \(${rowTex(BOOK[0])}\), so you expect \[${tex(BOOK[0][0])} \cdot 3 + ${tex(BOOK[0][1])} \cdot 2 + ${tex(BOOK[0][2])} \cdot 1 = ${tex(dot(BOOK[0], [3, 2, 1]))} \text{ ticks}.\] A thin phase lasts only \(1/(1 - ${tex(BOOK[0][0])}) = ${tex(1 / (1 - BOOK[0][0]))}\) minutes on average: the wide spread rarely lasts long.</p>`),
      later: L(T`<p>In Prozesse 5 fragst du, wie oft das Buch auf lange Sicht dünn ist – und warum das nicht die Antwort für die nächste Minute ist. Das Avellaneda–Stoikov-Modell in Prozesse 8 rechnet mit festen Parametern; Regime wie dünn, normal und tief als Markov-Kette sind eine naheliegende Erweiterung.</p>`,
        T`<p>In Processes 5 you ask how often the book is thin in the long run – and why that is not the answer for the next minute. The Avellaneda–Stoikov model in Processes 8 works with fixed parameters; Markov regimes such as thin, normal and deep are a natural extension.</p>`),
      tasks: [mmThinPhase, mmNextSpread, mmThinInTwo]
    });
  }
})(window.SL = window.SL || {});
