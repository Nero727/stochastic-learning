/* Stochastische Prozesse, Level 5: Markov-Ketten – Langzeitverhalten. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'prozesse';
  const NS = 'http://www.w3.org/2000/svg';

  // Counts and step numbers are exact: no relative tolerance.
  const INT = { abs: 0.01, rel: 0 };

  // ---------- Matrices (distributions are row vectors, one step is p -> pP) ----------

  // Removes floating-point noise such as 0.30000000000000004.
  const clean = (x) => Math.round(x * 1e10) / 1e10;
  const vecMat = (p, P) => P[0].map((_, j) => clean(p.reduce((s, x, i) => s + x * P[i][j], 0)));
  const matMul = (A, B) => A.map((row) => B[0].map((_, j) => clean(row.reduce((s, a, k) => s + a * B[k][j], 0))));
  function matPow(P, n) {
    let M = P.map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
    for (let k = 0; k < n; k += 1) M = matMul(M, P);
    return M;
  }
  function iterate(p, P, n) {
    let q = p;
    for (let k = 0; k < n; k += 1) q = vecMat(q, P);
    return q;
  }
  // With probability s the chain simply stays put, otherwise it follows P.
  const lazy = (P, s) => P.map((row, i) => row.map((x, j) => clean((1 - s) * x + (i === j ? s : 0))));

  // Stationary distribution of a chain with exactly one closed class:
  // the equations π(P − I) = 0, the last one replaced by π₁ + … + πₙ = 1 (Gauss–Jordan).
  function stationary(P) {
    const n = P.length;
    const A = [];
    for (let j = 0; j < n; j += 1) A.push(P.map((row, i) => row[j] - (i === j ? 1 : 0)).concat([0]));
    A[n - 1] = P.map(() => 1).concat([1]);
    for (let c = 0; c < n; c += 1) {
      let piv = c;
      for (let r = c + 1; r < n; r += 1) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      const tmp = A[c];
      A[c] = A[piv];
      A[piv] = tmp;
      for (let r = 0; r < n; r += 1) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k <= n; k += 1) A[r][k] -= f * A[c][k];
      }
    }
    return A.map((row, i) => clean(row[n] / row[i]));
  }

  // Which states can be reached (in any number of steps, including none) from which.
  function reachMatrix(P) {
    const n = P.length;
    const R = P.map((row, i) => row.map((x, j) => x > 0 || i === j));
    for (let k = 0; k < n; k += 1) {
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < n; j += 1) if (R[i][k] && R[k][j]) R[i][j] = true;
      }
    }
    return R;
  }
  const reachable = (P, i) => reachMatrix(P)[i].map((x, j) => (x ? j : -1)).filter((j) => j >= 0);

  // Communication classes in order of their smallest state; closed = no arrow leaves the class.
  function classesOf(P) {
    const R = reachMatrix(P);
    const n = P.length;
    const seen = P.map(() => false);
    const out = [];
    for (let i = 0; i < n; i += 1) {
      if (seen[i]) continue;
      const states = [];
      for (let j = 0; j < n; j += 1) {
        if (R[i][j] && R[j][i]) {
          states.push(j);
          seen[j] = true;
        }
      }
      const closed = states.every((a) => P[a].every((x, b) => x === 0 || states.includes(b)));
      out.push({ states, closed });
    }
    return out;
  }

  // One step of a simulated chain from a row of P.
  function stepFrom(rng, row) {
    const u = rng.uniform();
    let acc = 0;
    let last = 0;
    for (let j = 0; j < row.length; j += 1) {
      if (row[j] > 0) last = j;
      acc += row[j];
      if (u < acc) return j;
    }
    return last;
  }

  // ---------- Notation ----------

  // German separates vector entries with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const cellTex = (x, d) => (typeof x === 'string' ? x : tex(x, d));
  const vecTex = (v, d) => '(' + v.map((x) => cellTex(x, d)).join(SEP) + ')';
  const matTex = (M, d) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => cellTex(x, d)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  const setTex = (states) => T`\{` + states.map((s) => s + 1).join(', ') + T`\}`;
  const COLS = ['c-emp', 'c-theory', 'c-alt'];

  // A small table for a card's `given` box; the first cell of each row is the row label.
  const givenTable = (head, rows) => '<div class="table-scroll"><table class="stat-table"><thead><tr>'
    + head.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  // Transition table with state names: rows = now (from), columns = next step (to).
  function matTable(M, labels, o) {
    const opt = o || {};
    const d = opt.digits === undefined ? 2 : opt.digits;
    const hl = (i, j) => (opt.hl || []).some(([a, b]) => a === i && b === j);
    return '<div class="table-scroll"><table class="two-way"><thead><tr><th class="tw-total">' + L('von ↓<br>nach →', 'from ↓<br>to →') + '</th>' +
      labels.map((s) => '<th>' + s + '</th>').join('') + '</tr></thead><tbody>' +
      M.map((row, i) => '<tr><th>' + labels[i] + '</th>' + row.map((x, j) => '<td' + (hl(i, j) ? ' class="is-hl"' : '') + '>' + num(x, d) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }
  const tableWidget = (M, labels, o) => (el) => el.appendChild(h('div', { html: matTable(M, labels, o) }));

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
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

  // ---------- State diagrams (SVG) ----------

  function svgEl(tag, attrs, text) {
    const el = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, String(attrs[k]));
    });
    if (text !== undefined) el.textContent = text;
    return el;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  const pt = (p) => r1(p[0]) + ',' + r1(p[1]);
  const unit = (x, y) => {
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  const LOOP_DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const NODE_FS = 13;
  const nodeSize = (label) => ({ a: Math.max(24, 0.31 * NODE_FS * String(label).length + 11), b: 17 });
  const tagWidth = (text) => 7.2 * String(text).length + 8;

  /*
   * A state diagram. spec: { w, h, nodes: [{ label, x, y, loop }], edges: [{ from, to, label, bend }], hl: [node indices], aria }
   * Nodes are ellipses sized to their label; from === to draws a self-loop on the node's `loop` side (default up).
   * Two arrows between the same pair of states curve apart automatically. Colours come from the theme variables.
   */
  function diagram(spec) {
    const size = spec.nodes.map((n) => nodeSize(n.label));
    const svg = svgEl('svg', {
      viewBox: '0 0 ' + spec.w + ' ' + spec.h,
      role: 'img',
      'aria-label': spec.aria || '',
      style: 'display:block;width:100%;height:auto;max-width:' + Math.round(spec.w * 1.4) + 'px;margin:6px auto;overflow:visible'
    });
    const gEdges = svgEl('g');
    const gNodes = svgEl('g');
    const gLabels = svgEl('g');
    svg.appendChild(gEdges);
    svg.appendChild(gNodes);
    svg.appendChild(gLabels);
    const hl = new Set(spec.hl || []);
    const has = (i, j) => spec.edges.some((e) => e.from === i && e.to === j);

    // Point on the outline of node i in direction (dx, dy) from its centre.
    function rim(i, dx, dy) {
      const n = spec.nodes[i];
      const k = 1 / Math.sqrt(Math.pow(dx / size[i].a, 2) + Math.pow(dy / size[i].b, 2));
      return [n.x + k * dx, n.y + k * dy];
    }
    function tag(x, y, text) {
      const w = tagWidth(text);
      gLabels.appendChild(svgEl('rect', { x: r1(x - w / 2), y: r1(y - 8), width: r1(w), height: 16, rx: 4, style: 'fill:var(--surface);fill-opacity:0.92' }));
      gLabels.appendChild(svgEl('text', { x: r1(x), y: r1(y), 'text-anchor': 'middle', 'dominant-baseline': 'central', style: 'fill:var(--text);font-size:12px' }, text));
    }
    function arrow(d, tip, u, color, width) {
      const base = [tip[0] - 9 * u[0], tip[1] - 9 * u[1]];
      gEdges.appendChild(svgEl('path', { d, style: 'fill:none;stroke:' + color + ';stroke-width:' + width }));
      gEdges.appendChild(svgEl('polygon', {
        points: [tip, [base[0] - 4.5 * u[1], base[1] + 4.5 * u[0]], [base[0] + 4.5 * u[1], base[1] - 4.5 * u[0]]].map(pt).join(' '),
        style: 'fill:' + color
      }));
    }

    spec.edges.forEach((e) => {
      const color = 'var(--muted)';
      const width = 1.5;
      const c = spec.nodes[e.from];
      if (e.from === e.to) {
        const o = LOOP_DIRS[c.loop || 'up'];
        const p = [-o[1], o[0]];
        const vertical = o[0] === 0;
        const r0 = vertical ? size[e.from].b : size[e.from].a;
        const across = vertical ? size[e.from].a : size[e.from].b;
        const t = 8;
        const depth = r0 * Math.sqrt(1 - Math.pow(t / across, 2));
        const at = (s, q) => [c.x + o[0] * s + p[0] * q, c.y + o[1] * s + p[1] * q];
        const S = at(depth, -t);
        const E = at(depth, t);
        const C1 = at(r0 + 28, -20);
        const C2 = at(r0 + 28, 20);
        const u = unit(E[0] - C2[0], E[1] - C2[1]);
        const end = [E[0] - 7 * u[0], E[1] - 7 * u[1]];
        arrow('M' + pt(S) + ' C' + pt(C1) + ' ' + pt(C2) + ' ' + pt(end), E, u, color, width);
        if (e.label !== undefined) {
          const reach = r0 + 21 + (vertical ? 11 : 4 + tagWidth(e.label) / 2);
          const at0 = at(reach, 0);
          tag(at0[0], at0[1], e.label);
        }
        return;
      }
      const d = spec.nodes[e.to];
      const v = unit(d.x - c.x, d.y - c.y);
      const nrm = [v[1], -v[0]];
      const bend = e.bend !== undefined ? e.bend : (has(e.to, e.from) ? 16 : 0);
      const C = [(c.x + d.x) / 2 + 2 * bend * nrm[0], (c.y + d.y) / 2 + 2 * bend * nrm[1]];
      const S = rim(e.from, C[0] - c.x, C[1] - c.y);
      const E = rim(e.to, C[0] - d.x, C[1] - d.y);
      const u = unit(E[0] - C[0], E[1] - C[1]);
      const end = [E[0] - 7 * u[0], E[1] - 7 * u[1]];
      arrow('M' + pt(S) + ' Q' + pt(C) + ' ' + pt(end), E, u, color, width);
      if (e.label !== undefined) tag((S[0] + 2 * C[0] + E[0]) / 4, (S[1] + 2 * C[1] + E[1]) / 4, e.label);
    });

    spec.nodes.forEach((n, i) => {
      const on = hl.has(i);
      gNodes.appendChild(svgEl('ellipse', {
        cx: n.x,
        cy: n.y,
        rx: r1(size[i].a),
        ry: size[i].b,
        style: 'fill:' + (on ? 'var(--accent-soft)' : 'var(--surface)') + ';stroke:' + (on ? 'var(--accent)' : 'var(--text)') + ';stroke-width:' + (on ? 2.6 : 1.5)
      }));
      gNodes.appendChild(svgEl('text', { x: n.x, y: n.y, 'text-anchor': 'middle', 'dominant-baseline': 'central', style: 'fill:var(--text);font-size:' + NODE_FS + 'px;font-weight:600' }, n.label));
    });
    return svg;
  }

  // One arrow for every positive entry of P; labels are the probabilities unless a label function is given.
  function edgesOf(P, o) {
    const opt = o || {};
    const out = [];
    P.forEach((row, i) => row.forEach((x, j) => {
      if (x <= 0 || (opt.noLoops && i === j)) return;
      out.push({ from: i, to: j, label: opt.label ? opt.label(i, j, x) : num(x, 2), bend: opt.bends ? opt.bends[i + '-' + j] : undefined });
    }));
    return out;
  }
  const line3 = (labels) => labels.map((label, i) => ({ label, x: 45 + 105 * i, y: 62 }));

  // ---------- Shared models ----------

  const THIN = L('dünn', 'thin');
  const NORMAL = L('normal', 'normal');
  const DEEP = L('tief', 'deep');
  const BOOK_LABELS = [THIN, NORMAL, DEEP];
  // Order book per minute; it only moves to neighbouring states.
  const BOOK = [[0.5, 0.5, 0], [0.2, 0.65, 0.15], [0, 0.25, 0.75]];
  const BOOK_PI = stationary(BOOK);
  const BOOK_NODES = line3(BOOK_LABELS);
  const BOOK_ARIA = L('Zustandsdiagramm des Orderbuchs mit den Zuständen dünn, normal und tief', 'State diagram of the order book with the states thin, normal and deep');
  const bookDiagram = (el) => el.appendChild(diagram({ w: 300, h: 96, nodes: BOOK_NODES, edges: edgesOf(BOOK), aria: BOOK_ARIA }));

  const WAITING = L('wartet', 'waiting');
  const FILLED = L('ausgeführt', 'filled');
  const CANCELLED = L('storniert', 'cancelled');
  const ORDER_LABELS = [WAITING, FILLED, CANCELLED];
  // A limit order each second.
  const ORDER = [[0.7, 0.2, 0.1], [0, 1, 0], [0, 0, 1]];
  const ORDER_NODES = [{ label: WAITING, x: 150, y: 62 }, { label: FILLED, x: 68, y: 150, loop: 'down' }, { label: CANCELLED, x: 232, y: 150, loop: 'down' }];
  const orderDiagram = (el) => el.appendChild(diagram({
    w: 300,
    h: 210,
    nodes: ORDER_NODES,
    edges: edgesOf(ORDER),
    aria: L('Zustandsdiagramm einer Limit-Order: wartet, ausgeführt, storniert', 'State diagram of a limit order: waiting, filled, cancelled')
  }));

  const SHORT = L('short', 'short');
  const FLAT = L('flach', 'flat');
  const LONG = L('long', 'long');
  const STOP = L('Stopp', 'stop');
  const INV_LABELS = [SHORT, FLAT, LONG, STOP];
  // Inventory per minute; in short or long a risk limit stops trading for good with 0.1.
  const INV = [[0.4, 0.5, 0, 0.1], [0.3, 0.4, 0.3, 0], [0, 0.5, 0.4, 0.1], [0, 0, 0, 1]];
  const INV_NODES = [{ label: SHORT, x: 45, y: 58 }, { label: FLAT, x: 150, y: 58 }, { label: LONG, x: 255, y: 58 }, { label: STOP, x: 150, y: 150, loop: 'down' }];
  const invSpec = (o) => Object.assign({
    w: 300,
    h: 210,
    nodes: INV_NODES,
    edges: edgesOf(INV, { bends: { '0-3': -22, '2-3': 22 } }),
    aria: L('Zustandsdiagramm des Inventars: short, flach, long und Stopp', 'State diagram of the inventory: short, flat, long and stop')
  }, o);
  const invDiagram = (el) => el.appendChild(diagram(invSpec()));

  const CALM = L('ruhig', 'calm');
  const HECTIC = L('hektisch', 'hectic');
  const REGIME_LABELS = [CALM, HECTIC];
  // A market regime per minute: hectic phases persist.
  const REGIME = [[0.95, 0.05], [0.1, 0.9]];
  const REGIME_PI = stationary(REGIME);
  const regimeDiagram = (el) => el.appendChild(diagram({
    w: 300,
    h: 96,
    nodes: [{ label: CALM, x: 80, y: 62 }, { label: HECTIC, x: 220, y: 62 }],
    edges: edgesOf(REGIME),
    aria: L('Zustandsdiagramm des Markts: ruhig und hektisch', 'State diagram of the market: calm and hectic')
  }));

  // Inventory with exactly one fill per minute (limits ±1); s = chance of a minute without a fill.
  const FLIP = [[0, 1, 0], [0.5, 0, 0.5], [0, 1, 0]];
  const FLIP_PI = stationary(FLIP);
  const flipDiagramEl = (s) => diagram({
    w: 300,
    h: 96,
    nodes: line3([SHORT, FLAT, LONG]),
    edges: edgesOf(lazy(FLIP, s)),
    aria: L('Zustandsdiagramm des Inventars mit einem Fill pro Minute', 'State diagram of the inventory with one fill per minute')
  });

  // ---------- Lesson 1: communication classes ----------

  const BOOK_P2 = matPow(BOOK, 2);
  const BOOK_PATH = clean(BOOK[0][1] * BOOK[1][2]);
  const L1_A = [[0.5, 0.5, 0], [0.5, 0.5, 0], [0, 0.3, 0.7]];
  const L1_B = [[0.6, 0.4, 0, 0], [0.3, 0.7, 0, 0], [0.2, 0, 0.5, 0.3], [0, 0, 0, 1]];
  const L1_B_CLASSES = classesOf(L1_B).length;
  const L1_C = [[0.8, 0.2, 0], [0, 0.6, 0.4], [0.3, 0, 0.7]];
  const INV_CLASSES = classesOf(INV).length;

  // Pick a start state; every state reachable from it lights up.
  function reachExplorer(el) {
    let start = 1;
    const box = h('div');
    const out = h('p', { class: 'sim-stats' });
    const seg = SL.ui.segmented({
      label: L('Start', 'Start'),
      options: INV_LABELS.map((s, i) => ({ value: i, label: s })),
      value: start,
      onChange: (v) => {
        start = v;
        draw();
      }
    });
    el.append(seg.el, box, out);
    function draw() {
      const reach = reachable(INV, start);
      clear(box);
      box.appendChild(diagram(invSpec({ hl: reach })));
      out.textContent = L('Von „' + INV_LABELS[start] + '“ aus erreichbar: ', 'Reachable from “' + INV_LABELS[start] + '”: ') + reach.map((i) => INV_LABELS[i]).join(', ');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp5-klassen',
    area: AREA,
    level: 5,
    order: 1,
    title: L('Kommunikationsklassen', 'Communication classes'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Deine Limit-Order wartet im Orderbuch. In jeder Sekunde wartet sie mit Wahrscheinlichkeit ' + num(0.7) + ' weiter, wird mit ' + num(0.2) + ' ausgeführt oder mit ' + num(0.1) + ' storniert. Ausgeführt oder storniert bleibt sie für immer.</p><p>Wo steht die Order nach sehr langer Zeit?</p>',
          '<p>Your limit order is waiting in the order book. Each second it keeps waiting with probability ' + num(0.7) + ', is filled with ' + num(0.2) + ' or is cancelled with ' + num(0.1) + '. Once filled or cancelled, it stays that way for ever.</p><p>Where is the order after a very long time?</p>'),
        widget: orderDiagram,
        options: [
          { value: 'wait', label: L('Wahrscheinlich wartet sie noch', 'Most likely it is still waiting'), why: L('Dafür müsste sie Sekunde für Sekunde weiter warten: 0,7 · 0,7 · … wird schnell winzig.', 'That would need it to keep waiting second after second: 0.7 · 0.7 · … soon becomes tiny.') },
          { value: 'gone', label: L('Ausgeführt oder storniert – zurück kommt sie nie', 'Filled or cancelled – it never comes back'), why: L('Gutes Gespür. Diese Lektion sortiert Zustände danach, wer wen erreichen kann.', 'Good instinct. This lesson sorts states by who can reach whom.') },
          { value: 'any', label: L('Überall – sie wechselt ständig weiter', 'Anywhere – it keeps moving'), why: L('Aus „ausgeführt“ und „storniert“ führt kein Pfeil heraus.', 'No arrow leads out of “filled” and “cancelled”.') }
        ],
        explain: L('<p>Manche Zustände kann eine Kette verlassen und nie wieder betreten, andere hält sie für immer fest. Für das Langzeitverhalten fragen wir deshalb zuerst: Wer kann wen erreichen?</p>',
          '<p>Some states a chain can leave and never enter again; others hold it for ever. So for the long run we first ask: who can reach whom?</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Orderbuch wechselt jede Minute zwischen dünn, normal und tief – nach diesem Diagramm. Von dünn führt kein Pfeil direkt nach tief. Kann ein dünnes Buch trotzdem irgendwann tief werden?</p>',
          '<p>An order book switches every minute between thin, normal and deep – following this diagram. No arrow leads straight from thin to deep. Can a thin book still become deep at some point?</p>'),
        widget: bookDiagram,
        options: [
          { value: 'via', label: L('Ja – über normal', 'Yes – via normal') },
          { value: 'no', label: L('Nein – der Pfeil fehlt', 'No – the arrow is missing'), why: L('Ein direkter Pfeil fehlt, aber dünn → normal → tief ist ein Weg aus zwei Pfeilen.', 'There is no direct arrow, but thin → normal → deep is a path of two arrows.') },
          { value: 'past', label: L('Nur, wenn es früher schon einmal tief war', 'Only if it was deep at some earlier time'), why: L('Die Vergangenheit spielt keine Rolle. Es zählt nur, ob ein Weg aus Pfeilen nach tief führt.', 'The past plays no role. All that counts is whether a path of arrows leads to deep.') }
        ],
        answer: 'via',
        explain: L(T`<p>Zustand \(j\) heißt von \(i\) aus <strong>erreichbar</strong>, wenn ein Weg aus Pfeilen von \(i\) nach \(j\) führt – egal wie lang. Jeder Pfeil steht für eine Übergangswahrscheinlichkeit größer als 0.</p>`,
          T`<p>State \(j\) is called <strong>reachable</strong> from \(i\) if a path of arrows leads from \(i\) to \(j\) – however long. Every arrow stands for a transition probability greater than 0.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Nach wie vielen Minuten kann ein dünnes Buch <strong>frühestens</strong> tief sein?</p>', '<p>After how many minutes can a thin book be deep at the <strong>earliest</strong>?</p>'),
        widget: bookDiagram,
        answer: 2,
        tol: INT,
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: 1, message: L(T`In einer Minute geht es nicht: \(P_{13} = 0\), es gibt keinen direkten Pfeil.`, T`It cannot happen in one minute: \(P_{13} = 0\), there is no direct arrow.`) },
          { value: 3, message: L('Es geht schneller: Zähle die Pfeile auf dem kürzesten Weg.', 'It can happen sooner: count the arrows on the shortest path.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Pfeile hat der kürzeste Weg von dünn nach tief?</p>', '<p>How many arrows does the shortest path from thin to deep have?</p>'),
          options: [
            { value: 1, label: '1', why: L('Von dünn nach tief führt kein Pfeil.', 'No arrow leads from thin to deep.') },
            { value: 2, label: '2' },
            { value: 3, label: '3', why: L('Es gibt einen kürzeren Weg über normal.', 'There is a shorter path via normal.') }
          ],
          answer: 2,
          explain: L('Dünn → normal → tief: zwei Pfeile, also zwei Minuten.', 'Thin → normal → deep: two arrows, so two minutes.')
        },
        explain: L(T`<p>Zwei Minuten: Der Weg dünn → normal → tief hat die Wahrscheinlichkeit \(${tex(BOOK[0][1])} \cdot ${tex(BOOK[1][2])} = ${tex(BOOK_PATH)}\). In der Matrix ist \(P_{13} = 0\), aber \((P^2)_{13} = ${tex(BOOK_P2[0][2])} > 0\). Erreichbar heißt also: Für irgendein \(n\) ist \((P^n)_{ij} > 0\).</p>`,
          T`<p>Two minutes: the path thin → normal → deep has probability \(${tex(BOOK[0][1])} \cdot ${tex(BOOK[1][2])} = ${tex(BOOK_PATH)}\). In the matrix \(P_{13} = 0\), but \((P^2)_{13} = ${tex(BOOK_P2[0][2])} > 0\). So reachable means: \((P^n)_{ij} > 0\) for some \(n\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei Zustände <strong>kommunizieren</strong>, wenn jeder den anderen erreichen kann. Kommunizieren dünn und tief?</p>', '<p>Two states <strong>communicate</strong> if each can reach the other. Do thin and deep communicate?</p>'),
        widget: bookDiagram,
        options: [
          { value: 'yes', label: L('Ja – über normal geht es in beide Richtungen', 'Yes – via normal it works both ways') },
          { value: 'one', label: L('Nein – es geht nur von dünn nach tief', 'No – it only works from thin to deep'), why: L('Auch zurück gibt es einen Weg: tief → normal → dünn.', 'There is a way back too: deep → normal → thin.') },
          { value: 'nb', label: L('Nein – sie sind keine Nachbarn', 'No – they are not neighbours'), why: L('Kommunizieren verlangt keinen direkten Pfeil, nur Wege in beide Richtungen.', 'Communicating does not need a direct arrow, only paths in both directions.') }
        ],
        answer: 'yes',
        explain: L('<p>Im Orderbuch kommunizieren alle drei Zustände miteinander. Eine Gruppe von Zuständen, die alle miteinander kommunizieren, heißt <strong>Kommunikationsklasse</strong>. Das Orderbuch hat genau eine Klasse: {dünn, normal, tief}.</p>',
          '<p>In the order book all three states communicate with each other. A group of states that all communicate with each other is called a <strong>communication class</strong>. The order book has exactly one class: {thin, normal, deep}.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zurück zur Limit-Order. Kommunizieren „wartet“ und „ausgeführt“?</p>', '<p>Back to the limit order. Do “waiting” and “filled” communicate?</p>'),
        widget: orderDiagram,
        options: [
          { value: 'no', label: L('Nein – von „ausgeführt“ führt kein Weg zurück', 'No – no path leads back from “filled”') },
          { value: 'yes', label: L('Ja – zwischen ihnen gibt es einen Pfeil', 'Yes – there is an arrow between them'), why: L('Der Pfeil zeigt nur in eine Richtung. Kommunizieren braucht Wege in beide.', 'The arrow points one way only. Communicating needs paths both ways.') }
        ],
        answer: 'no',
        explain: L('<p>„Ausgeführt“ ist von „wartet“ aus erreichbar, aber nicht umgekehrt. Hier bildet jeder Zustand seine eigene Klasse: {wartet}, {ausgeführt} und {storniert}.</p>',
          '<p>“Filled” is reachable from “waiting”, but not the other way round. Here every state forms its own class: {waiting}, {filled} and {cancelled}.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Zustand \(i\) mit \(P_{ii} = 1\) heißt <strong>absorbierend</strong>: Einmal dort, bleibt die Kette für immer. Welche Zustände der Order sind absorbierend?</p>`,
          T`<p>A state \(i\) with \(P_{ii} = 1\) is called <strong>absorbing</strong>: once there, the chain stays for ever. Which states of the order are absorbing?</p>`),
        widget: tableWidget(ORDER, ORDER_LABELS),
        options: [
          { value: 'fc', label: L('„ausgeführt“ und „storniert“', '“filled” and “cancelled”') },
          { value: 'w', label: L('nur „wartet“', 'only “waiting”'), why: L(T`„Wartet“ hat \(P_{11} = ${tex(ORDER[0][0])} < 1\): Die Order kann den Zustand verlassen.`, T`“Waiting” has \(P_{11} = ${tex(ORDER[0][0])} < 1\): the order can leave this state.`) },
          { value: 'all', label: L('alle drei', 'all three'), why: L(T`„Wartet“ hat \(P_{11} = ${tex(ORDER[0][0])} < 1\): Die Order kann den Zustand verlassen.`, T`“Waiting” has \(P_{11} = ${tex(ORDER[0][0])} < 1\): the order can leave this state.`) }
        ],
        answer: 'fc',
        explain: L('<p>In der Matrix erkennst du einen absorbierenden Zustand an der 1 auf der Diagonale, im Diagramm an der Schleife mit 1: Kein Pfeil führt heraus. Ein absorbierender Zustand ist immer eine Klasse für sich.</p>',
          '<p>In the matrix you recognise an absorbing state by the 1 on the diagonal, in the diagram by the loop labelled 1: no arrow leads out. An absorbing state is always a class of its own.</p>')
      },
      {
        type: 'number',
        body: L('<p>Das Inventar eines Market Makers ist short, flach oder long. In short oder long greift mit ' + num(0.1) + ' pro Minute ein Risikolimit: Der Handel stoppt für immer. Wähle Startzustände und sieh, was erreichbar ist.</p><p>Wie viele Kommunikationsklassen hat diese Kette?</p>',
          '<p>A market maker’s inventory is short, flat or long. In short or long a risk limit kicks in with ' + num(0.1) + ' per minute: trading stops for good. Choose start states and see what is reachable.</p><p>How many communication classes does this chain have?</p>'),
        widget: reachExplorer,
        answer: INV_CLASSES,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Vom Stopp aus ist nichts anderes erreichbar – er kommuniziert mit keinem anderen Zustand.', 'Nothing else is reachable from the stop – it communicates with no other state.') },
          { value: 3, message: L('Short und long kommunizieren über flach: short → flach → long und zurück.', 'Short and long communicate via flat: short → flat → long and back.') },
          { value: 4, message: L('Short, flach und long erreichen sich gegenseitig – sie bilden zusammen eine Klasse.', 'Short, flat and long reach each other – together they form one class.') }
        ],
        scaffold: {
          body: L('<p>Kann „long“ den Zustand „short“ erreichen – und umgekehrt?</p>', '<p>Can “long” reach “short” – and the other way round?</p>'),
          options: [
            { value: 'both', label: L('Ja, in beide Richtungen über flach', 'Yes, both ways via flat') },
            { value: 'no', label: L('Nein', 'No'), why: L('Wähle „long“ als Start: „short“ leuchtet auf. Über flach geht es in beide Richtungen.', 'Choose “long” as the start: “short” lights up. Via flat it works both ways.') }
          ],
          answer: 'both',
          explain: L('Also gehören short, flach und long in dieselbe Klasse.', 'So short, flat and long belong to the same class.')
        },
        explain: L('<p>Zwei Klassen: {short, flach, long} und {Stopp}. Die erste Klasse kann die Kette verlassen, aber nie wieder betreten. Eine Klasse, aus der kein Pfeil herausführt, heißt <strong>abgeschlossen</strong> – hier {Stopp}.</p>',
          '<p>Two classes: {short, flat, long} and {stop}. The chain can leave the first class but never enter it again. A class that no arrow leaves is called <strong>closed</strong> – here {stop}.</p>')
      },
      {
        type: 'choice',
        given: L('Verbindungen: Orderbuch dünn ↔ normal ↔ tief; Inventar short ↔ flach ↔ long, zusätzlich short → Stopp und long → Stopp; Limit-Order wartet → ausgeführt oder storniert. Aus Stopp, ausgeführt und storniert führt kein Weg zurück.',
          'Connections: order book thin ↔ normal ↔ deep; inventory short ↔ flat ↔ long, plus short → stop and long → stop; limit order waiting → filled or cancelled. From stop, filled and cancelled there is no way back.'),
        body: L('<p>Eine Kette, deren Zustände alle in einer einzigen Klasse liegen, heißt <strong>irreduzibel</strong>. Welche Kette dieser Lektion ist irreduzibel?</p>',
          '<p>A chain whose states all lie in a single class is called <strong>irreducible</strong>. Which chain of this lesson is irreducible?</p>'),
        options: [
          { value: 'book', label: L('das Orderbuch (dünn, normal, tief)', 'the order book (thin, normal, deep)') },
          { value: 'order', label: L('die Limit-Order', 'the limit order'), why: L('Drei Klassen: Aus „ausgeführt“ und „storniert“ führt kein Weg zurück.', 'Three classes: no path leads back from “filled” and “cancelled”.') },
          { value: 'inv', label: L('das Inventar mit Stopp', 'the inventory with the stop'), why: L('Zwei Klassen: Vom Stopp aus ist nichts anderes erreichbar.', 'Two classes: nothing else is reachable from the stop.') }
        ],
        answer: 'book',
        explain: L('<p>Irreduzibel heißt: Jeder Zustand ist von jedem aus erreichbar. Für solche Ketten ist das Langzeitverhalten am übersichtlichsten – das zeigen die nächsten Lektionen.</p>',
          '<p>Irreducible means: every state can be reached from every state. For such chains the long run is the easiest to describe – the next lessons show how.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Auch ohne Diagramm: Jeder Eintrag \(P_{ij} > 0\) ist ein Pfeil von \(i\) nach \(j\). Welche Klasse dieser Kette ist abgeschlossen?</p>\[P = ${matTex(L1_A)}\]`,
          T`<p>Even without a diagram: every entry \(P_{ij} > 0\) is an arrow from \(i\) to \(j\). Which class of this chain is closed?</p>\[P = ${matTex(L1_A)}\]`),
        options: [
          { value: '12', label: T`\(\{1, 2\}\)` },
          { value: '3', label: T`\(\{3\}\)`, why: L(T`Aus 3 führt ein Pfeil nach 2 (\(P_{32} = ${tex(L1_A[2][1])}\)) – und von dort nie zurück. Die Kette kann \(\{3\}\) also verlassen.`, T`An arrow leads from 3 to 2 (\(P_{32} = ${tex(L1_A[2][1])}\)) – and never back from there. So the chain can leave \(\{3\}\).`) },
          { value: '123', label: T`\(\{1, 2, 3\}\)`, why: L('1, 2 und 3 bilden keine Klasse: Von 1 und 2 aus ist 3 nicht erreichbar – Spalte 3 hat dort Nullen.', '1, 2 and 3 do not form one class: 3 cannot be reached from 1 or 2 – column 3 has zeros there.') }
        ],
        answer: '12',
        explain: L(T`<p>Die Zeilen 1 und 2 haben in Spalte 3 eine 0: Aus \(\{1, 2\}\) führt kein Pfeil heraus. Zustand 3 bildet eine eigene Klasse, die die Kette verlassen kann.</p>`,
          T`<p>Rows 1 and 2 have a 0 in column 3: no arrow leads out of \(\{1, 2\}\). State 3 forms a class of its own, which the chain can leave.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie viele Kommunikationsklassen hat diese Kette mit den Zuständen 1 bis 4?</p>\[P = ${matTex(L1_B)}\]`,
          T`<p>How many communication classes does this chain with the states 1 to 4 have?</p>\[P = ${matTex(L1_B)}\]`),
        answer: L1_B_CLASSES,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Zustand 3 erreicht 1, aber 1 erreicht nicht 3: 3 bildet eine eigene Klasse.', 'State 3 reaches 1, but 1 does not reach 3: 3 forms a class of its own.') },
          { value: 4, message: L('1 und 2 erreichen sich gegenseitig – sie bilden zusammen eine Klasse.', '1 and 2 reach each other – together they form one class.') }
        ],
        explain: L(T`<p>Drei Klassen: \(\{1, 2\}\) (abgeschlossen), \(\{3\}\) (die Kette verlässt sie nach 1 oder 4) und \(\{4\}\) (absorbierend).</p>`,
          T`<p>Three classes: \(\{1, 2\}\) (closed), \(\{3\}\) (the chain leaves it for 1 or 4) and \(\{4\}\) (absorbing).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Ist diese Kette irreduzibel?</p>\[P = ${matTex(L1_C)}\]`, T`<p>Is this chain irreducible?</p>\[P = ${matTex(L1_C)}\]`),
        options: [
          { value: 'yes', label: L('Ja – über den Kreis 1 → 2 → 3 → 1 erreicht jeder Zustand jeden', 'Yes – via the cycle 1 → 2 → 3 → 1 every state reaches every other') },
          { value: 'back', label: L('Nein – von 2 führt kein Pfeil zurück nach 1', 'No – no arrow leads from 2 back to 1'), why: L('Ein direkter Pfeil fehlt, aber der Weg 2 → 3 → 1 führt zurück.', 'There is no direct arrow, but the path 2 → 3 → 1 leads back.') },
          { value: 'zero', label: L(T`Nein – \(P_{13} = 0\)`, T`No – \(P_{13} = 0\)`), why: L('Von 1 nach 3 geht es über 2: 1 → 2 → 3.', 'From 1 to 3 you go via 2: 1 → 2 → 3.') }
        ],
        answer: 'yes',
        explain: L('<p>Ja. Drei Pfeile im Kreis reichen: Jeder Zustand erreicht jeden anderen, alle drei bilden eine Klasse.</p>',
          '<p>Yes. Three arrows in a cycle are enough: every state reaches every other one, and all three form one class.</p>')
      }
    ]
  });

  // ---------- Lesson 2: recurrence and transience ----------

  const CALM_STAY100 = Math.pow(REGIME[0][0], 100);
  // From short (or long) the inventory reaches flat before the stop with 0.5 / (0.5 + 0.1).
  const ESC = clean(INV[0][1] / (INV[0][1] + INV[0][3]));
  const F_FLAT = clean(INV[1][1] + (INV[1][0] + INV[1][2]) * ESC);
  const VISITS = Math.round(1 / (1 - F_FLAT));
  const NARROW = L('eng', 'narrow');
  const WIDE = L('weit', 'wide');
  const HALT_LABELS = [NARROW, WIDE, L('ausgesetzt', 'halted')];
  const HALT = [[0.5, 0.5, 0], [0.6, 0.3, 0.1], [0, 0, 1]];
  const HALT_ESC = clean(HALT[1][0] / (HALT[1][0] + HALT[1][2]));
  const F_NARROW = clean(HALT[0][0] + HALT[0][1] * HALT_ESC);
  const NARROW_VISITS = Math.round(1 / (1 - F_NARROW));

  // Rounds from "flat" until the stop; counts the visits to flat (start included).
  function visitSim(el, api) {
    const GOAL = 300;
    const MAXK = 30;
    const visits = [];
    let lastPath = null;
    const pathBox = h('div', { class: 'chart-wrap' });
    const histBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    // Display rows from top to bottom: long, flat, short, stop.
    const ROW = [1, 2, 3, 0];
    const ROW_LABEL = [STOP, SHORT, FLAT, LONG];
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('100 Runden', '100 rounds'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1 Runde', '1 round'), () => run(1))),
      pathBox, histBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Simulation', 'simulation') }, { cls: 'c-theory', label: L('Theorie (geometrisch)', 'theory (geometric)') }]),
      stats, goal);

    function oneRun() {
      let s = 1;
      let k = 1;
      const path = [1];
      for (let t = 0; t < 20000 && s !== 3; t += 1) {
        s = stepFrom(api.rng, INV[s]);
        if (path.length < 400) path.push(s);
        if (s === 1) k += 1;
      }
      lastPath = path;
      return k;
    }

    function run(m) {
      for (let i = 0; i < m; i += 1) visits.push(oneRun());
      draw();
      if (visits.length >= GOAL) api.done();
    }

    function draw() {
      clear(pathBox);
      if (lastPath) {
        pathBox.appendChild(h('p', { class: 'chart-title' }, L('Letzte Runde', 'Last round')));
        const pts = lastPath.map((s, t) => [t, ROW[s]]);
        const c = SL.Chart(pathBox, {
          x: [0, Math.max(20, pts.length - 1)],
          y: [-0.5, 3.5],
          height: 130,
          yTicks: [0, 1, 2, 3],
          yFormat: (v) => ROW_LABEL[v] || '',
          xLabel: L('Minute', 'minute'),
          margin: { left: 52 }
        });
        c.step(pts, { cls: 'c-emp' });
        c.dots(pts.filter((p) => p[1] === 2), { cls: 'c-theory', r: 3 });
      }
      clear(histBox);
      const n = visits.length;
      const counts = [];
      for (let k = 1; k <= MAXK; k += 1) counts.push(0);
      let over = 0;
      visits.forEach((k) => {
        if (k <= MAXK) counts[k - 1] += 1;
        else over += 1;
      });
      const shares = counts.map((c, i) => ({ x: i + 1, y: n ? c / n : 0 }));
      const theory = counts.map((_, i) => [i + 1, Math.pow(F_FLAT, i) * (1 - F_FLAT)]);
      const top = Math.max(0.12, ...shares.map((b) => b.y)) * 1.15;
      SL.Chart(histBox, { x: [0.3, MAXK + 0.7], y: [0, top], height: 170, xLabel: L('Besuche in flach pro Runde', 'visits to flat per round'), yFormat: (v) => num(v, 2) })
        .bars(shares, { cls: 'c-emp', width: 0.8 })
        .dots(theory, { cls: 'c-theory', r: 2.6 });
      const mean = n ? visits.reduce((a, b) => a + b, 0) / n : NaN;
      stats.textContent = n
        ? L('Runden: ' + n + '; Besuche in flach im Mittel: ' + num(mean, 2) + ' (Theorie: ' + VISITS + '); mehr als ' + MAXK + ' Besuche: ' + over,
          'Rounds: ' + n + '; mean visits to flat: ' + num(mean, 2) + ' (theory: ' + VISITS + '); more than ' + MAXK + ' visits: ' + over)
        : L('Noch keine Runde.', 'No rounds yet.');
      goal.textContent = n >= GOAL
        ? L('Ziel erreicht. Mehr Runden machen das Bild noch glatter.', 'Goal reached. More rounds make the picture smoother still.')
        : L('Simuliere mindestens ' + GOAL + ' Runden.', 'Simulate at least ' + GOAL + ' rounds.');
    }
    draw();
  }

  const HALT_TABLE = matTable(HALT, HALT_LABELS);

  SL.registerCardLesson({
    id: 'sp5-rekurrenz',
    area: AREA,
    level: 5,
    order: 2,
    title: L('Rekurrenz und Transienz', 'Recurrence and transience'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Das Inventar aus der letzten Lektion: In short oder long stoppt ein Risikolimit den Handel mit ' + num(0.1) + ' pro Minute – für immer.</p><p>Der Tag beginnt flach. Wie oft ist das Inventar danach wieder flach?</p>',
          '<p>The inventory from the last lesson: in short or long a risk limit stops trading with probability ' + num(0.1) + ' per minute – for good.</p><p>The day starts flat. How often is the inventory flat again after that?</p>'),
        widget: invDiagram,
        options: [
          { value: 'forever', label: L('Immer wieder, ohne Ende', 'Again and again, without end'), why: L('Jeder Ausflug nach short oder long birgt das Risiko des Stopps – irgendwann greift er.', 'Every trip to short or long carries the risk of the stop – at some point it hits.') },
          { value: 'some', label: L('Einige Male – dann greift der Stopp', 'A number of times – then the stop hits'), why: L('Genau das rechnen wir aus: Wie wahrscheinlich ist eine Rückkehr, und wie oft kommt sie im Mittel?', 'That is exactly what we will work out: how likely is a return, and how often does it happen on average?') },
          { value: 'never', label: L('Nie wieder', 'Never again'), why: L('Flach bleibt es sofort mit 0,4, und aus short und long geht es oft zurück.', 'It stays flat at once with 0.4, and it often comes back from short and long.') }
        ],
        explain: L('<p>Ob und wie oft eine Kette zu einem Zustand zurückkehrt, teilt die Zustände in zwei Sorten. Zuerst ein einfacheres Beispiel.</p>',
          '<p>Whether and how often a chain returns to a state splits the states into two kinds. First a simpler example.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Markt ist jede Minute ruhig oder hektisch. Gerade ist er ruhig geworden, und ruhig bleibt er mit ' + num(0.95) + ' pro Minute. Wird er irgendwann wieder hektisch?</p>',
          '<p>A market is calm or hectic every minute. It has just turned calm, and it stays calm with ' + num(0.95) + ' per minute. Will it ever be hectic again?</p>'),
        widget: regimeDiagram,
        options: [
          { value: 'sure', label: L('Ja, mit Wahrscheinlichkeit 1', 'Yes, with probability 1') },
          { value: 'p05', label: L('Nur mit Wahrscheinlichkeit ' + num(0.05), 'Only with probability ' + num(0.05)), why: L(T`\(${tex(0.05)}\) ist die Chance pro Minute. Er müsste <em>jede</em> Minute ruhig bleiben – und \(${tex(0.95)}^n\) wird mit wachsendem \(n\) beliebig klein.`, T`\(${tex(0.05)}\) is the chance per minute. It would have to stay calm <em>every</em> minute – and \(${tex(0.95)}^n\) becomes as small as you like as \(n\) grows.`) },
          { value: 'maybe', label: L('Vielleicht nie – meistens bleibt er ja ruhig', 'Perhaps never – after all, it mostly stays calm'), why: L('In jeder einzelnen Minute meistens ja. Für immer ruhig zu bleiben hat aber die Wahrscheinlichkeit 0.', 'In each single minute, mostly yes. But staying calm for ever has probability 0.') }
        ],
        answer: 'sure',
        explain: L(T`<p>Für immer ruhig zu bleiben hieße \(${tex(0.95)} \cdot ${tex(0.95)} \cdots\) – schon nach 100 Minuten ist \(${tex(0.95)}^{100} \approx ${tex(CALM_STAY100, 3)}\). Der Markt wird also mit Wahrscheinlichkeit 1 wieder hektisch – und ebenso jedes weitere Mal.</p>`,
          T`<p>Staying calm for ever would mean \(${tex(0.95)} \cdot ${tex(0.95)} \cdots\) – after just 100 minutes \(${tex(0.95)}^{100} \approx ${tex(CALM_STAY100, 3)}\). So the market turns hectic again with probability 1 – and likewise every further time.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Zurück zur Limit-Order. Sie wartet gerade. Wie wahrscheinlich ist sie zu <strong>irgendeinem</strong> späteren Zeitpunkt wieder im Zustand „wartet“?</p>',
          '<p>Back to the limit order. It is waiting right now. How likely is it to be in the state “waiting” again at <strong>some</strong> later time?</p>'),
        widget: orderDiagram,
        answer: ORDER[0][0],
        hint: L('Hat die Order „wartet“ einmal verlassen, kommt sie nie zurück.', 'Once the order has left “waiting”, it never comes back.'),
        mistakes: [
          { value: 1, message: L('Sie muss nicht weiter warten: Mit 0,3 verlässt sie den Zustand sofort – und kehrt nie zurück.', 'It need not keep waiting: with 0.3 it leaves the state at once – and never returns.') },
          { value: 0.3, message: L('Das ist die Chance, sofort ausgeführt oder storniert zu werden.', 'That is the chance of being filled or cancelled at once.') }
        ],
        explain: L(T`<p>Nur wenn sie gleich weiter wartet, ist sie später wieder dort: \(${tex(ORDER[0][0])}\). Diese Zahl heißt <strong>Rückkehrwahrscheinlichkeit</strong> \(f\): die Wahrscheinlichkeit, nach dem Start irgendwann wieder im Startzustand zu sein. Für „wartet“ ist \(f = ${tex(ORDER[0][0])}\), für „hektisch“ im Markt ist \(f = 1\).</p>`,
          T`<p>Only if it keeps waiting right away is it there again later: \(${tex(ORDER[0][0])}\). This number is called the <strong>return probability</strong> \(f\): the probability of being back in the start state at some time after the start. For “waiting” \(f = ${tex(ORDER[0][0])}\); for “hectic” in the market \(f = 1\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Die Rückkehrwahrscheinlichkeit beträgt für „hektisch“ im Markt \(f = 1\) und für „wartet“ bei der Limit-Order \(f = ${tex(ORDER[0][0])}\).`,
          T`The return probability is \(f = 1\) for “hectic” in the market and \(f = ${tex(ORDER[0][0])}\) for “waiting” with the limit order.`),
        body: L(T`<p>Ein Zustand mit \(f = 1\) heißt <strong>rekurrent</strong>, einer mit \(f < 1\) <strong>transient</strong>. Was sind „hektisch“ im Markt und „wartet“ bei der Order?</p>`,
          T`<p>A state with \(f = 1\) is called <strong>recurrent</strong>, one with \(f < 1\) <strong>transient</strong>. What are “hectic” in the market and “waiting” for the order?</p>`),
        options: [
          { value: 'ok', label: L('hektisch: rekurrent; wartet: transient', 'hectic: recurrent; waiting: transient') },
          { value: 'rr', label: L('beide rekurrent', 'both recurrent'), why: L(T`Die Order kehrt nur mit \(f = ${tex(ORDER[0][0])}\) zurück – weniger als 1.`, T`The order only returns with \(f = ${tex(ORDER[0][0])}\) – less than 1.`) },
          { value: 'tt', label: L('beide transient', 'both transient'), why: L(T`Der Markt wird mit Sicherheit wieder hektisch: \(f = 1\).`, T`The market surely turns hectic again: \(f = 1\).`) },
          { value: 'swap', label: L('hektisch: transient; wartet: rekurrent', 'hectic: transient; waiting: recurrent'), why: L('Genau andersherum: Der Markt kommt sicher zurück, die Order nicht.', 'Exactly the other way round: the market surely comes back, the order does not.') }
        ],
        answer: 'ok',
        explain: L('<p>Rekurrent: Die Kette kommt mit Sicherheit zurück – und dann wieder und wieder, also unendlich oft. Transient: Irgendwann verlässt sie den Zustand für immer.</p>',
          '<p>Recurrent: the chain surely comes back – and then again and again, so infinitely often. Transient: at some point it leaves the state for good.</p>')
      },
      {
        type: 'number',
        body: L('<p>Jetzt das Inventar. Aus short geht es mit ' + num(0.5) + ' nach flach, mit ' + num(0.4) + ' bleibt es short, mit ' + num(0.1) + ' greift der Stopp. Wie wahrscheinlich erreicht es von short aus flach, <strong>bevor</strong> der Stopp greift?</p>',
          '<p>Now the inventory. From short it goes to flat with ' + num(0.5) + ', stays short with ' + num(0.4) + ', and the stop hits with ' + num(0.1) + '. Starting from short, how likely does it reach flat <strong>before</strong> the stop hits?</p>'),
        widget: invDiagram,
        answer: ESC,
        answerText: L('5/6 ≈ 0,833', '5/6 ≈ 0.833'),
        mistakes: [
          { value: 0.5, message: L('Bleibt es short, ist nichts verloren: In der nächsten Minute hat es wieder dieselben Chancen.', 'If it stays short, nothing is lost: next minute it has the same chances again.') },
          { value: 0.9, message: L('0,9 heißt nur „kein Stopp in dieser Minute“. Bleibt es short, kann der Stopp später noch kommen.', '0.9 only means “no stop in this minute”. If it stays short, the stop can still come later.') },
          { value: 1 / 6, message: L('Das ist die Chance, dass der Stopp zuerst kommt.', 'That is the chance that the stop comes first.') }
        ],
        scaffold: {
          body: L('<p>Minuten, in denen es short bleibt, schieben die Entscheidung nur auf. Wenn das Inventar short <strong>verlässt</strong> – wie wahrscheinlich geht es dann nach flach?</p>',
            '<p>Minutes in which it stays short only postpone the decision. When the inventory <strong>leaves</strong> short – how likely does it go to flat?</p>'),
          options: [
            { value: 'ok', label: T`\(\tfrac{${tex(0.5)}}{${tex(0.5)} + ${tex(0.1)}}\)` },
            { value: 'p', label: T`\(${tex(0.5)}\)`, why: L('0,5 gilt für jede Minute – auch für die, in denen es short bleibt. Gefragt ist der Anteil unter den Minuten, in denen es short verlässt.', '0.5 applies to every minute – including those in which it stays short. The question is about the share among the minutes in which it leaves short.') },
            { value: 'q', label: T`\(\tfrac{${tex(0.5)}}{${tex(0.9)}}\)`, why: L('0,9 = 0,5 + 0,4 enthält das Bleiben. Verlassen wird short nur mit 0,5 + 0,1.', '0.9 = 0.5 + 0.4 includes staying. Short is only left with 0.5 + 0.1.') }
          ],
          answer: 'ok',
          explain: L('Bedingte Wahrscheinlichkeit: 0,5 von insgesamt 0,6 für „verlässt short“.', 'Conditional probability: 0.5 out of a total of 0.6 for “leaves short”.')
        },
        explain: L(T`<p>\(\tfrac{${tex(0.5)}}{${tex(0.5)} + ${tex(0.1)}} = \tfrac56 \approx ${tex(ESC, 3)}\). Ein Wettlauf zweier Ausgänge – die Minuten in short verzögern ihn nur. Von long aus gilt dasselbe.</p>`,
          T`<p>\(\tfrac{${tex(0.5)}}{${tex(0.5)} + ${tex(0.1)}} = \tfrac56 \approx ${tex(ESC, 3)}\). A race between two exits – the minutes in short only delay it. The same holds from long.</p>`)
      },
      {
        type: 'number',
        given: L(T`Von short oder long aus erreicht das Inventar flach, bevor der Stopp greift, mit \(\tfrac{${tex(0.5)}}{${tex(0.5)} + ${tex(0.1)}} = \tfrac56\).`,
          T`From short or long the inventory reaches flat before the stop hits with \(\tfrac{${tex(0.5)}}{${tex(0.5)} + ${tex(0.1)}} = \tfrac56\).`),
        body: L(T`<p>Von flach aus bleibt das Inventar mit ${num(0.4)} flach und geht mit ${num(0.6)} nach short oder long. Wie groß ist die Rückkehrwahrscheinlichkeit \(f\) für flach?</p>`,
          T`<p>From flat the inventory stays flat with ${num(0.4)} and moves to short or long with ${num(0.6)}. What is the return probability \(f\) of flat?</p>`),
        widget: invDiagram,
        answer: F_FLAT,
        mistakes: [
          { value: INV[1][1], message: L('Das ist nur die sofortige Rückkehr. Auch über short oder long kommt das Inventar oft zurück.', 'That is only the immediate return. The inventory also often comes back via short or long.') },
          { value: clean(0.6 * ESC), message: L('Das ist nur der Weg über short oder long. Sofort flach zu bleiben zählt auch als Rückkehr.', 'That is only the path via short or long. Staying flat right away also counts as a return.') },
          { value: ESC, message: L('Das gilt ab short. Von flach aus kommt der direkte Weg dazu.', 'That holds from short. From flat the direct way comes on top.') },
          { value: 1, message: L('Mit 0,6 · 1/6 = 0,1 greift vorher der Stopp.', 'With 0.6 · 1/6 = 0.1 the stop hits first.') }
        ],
        scaffold: {
          body: L('<p>Welche Wege führen zurück nach flach?</p>', '<p>Which ways lead back to flat?</p>'),
          options: [
            { value: 'both', label: L('sofort flach bleiben – oder erst short/long, dann zurück', 'stay flat right away – or first short/long, then back') },
            { value: 'via', label: L('nur über short oder long', 'only via short or long'), why: L('Flach zu bleiben zählt auch: Dann ist die Kette in Minute 1 wieder flach.', 'Staying flat counts too: then the chain is flat again in minute 1.') },
            { value: 'stay', label: L('nur sofort flach bleiben', 'only staying flat right away'), why: L('Auch über short oder long kommt das Inventar oft zurück – mit 5/6.', 'The inventory also often comes back via short or long – with 5/6.') }
          ],
          answer: 'both',
          explain: L('Zwei Wege: 0,4 direkt, oder 0,6 nach short/long und dann mit 5/6 zurück.', 'Two ways: 0.4 directly, or 0.6 to short/long and then back with 5/6.')
        },
        explain: L(T`<p>\(${tex(0.4)} + ${tex(0.6)} \cdot \tfrac56 = ${tex(0.4)} + ${tex(0.5)} = ${tex(F_FLAT)} < 1\). Flach ist also <strong>transient</strong> – obwohl eine Rückkehr sehr wahrscheinlich ist.</p>`,
          T`<p>\(${tex(0.4)} + ${tex(0.6)} \cdot \tfrac56 = ${tex(0.4)} + ${tex(0.5)} = ${tex(F_FLAT)} < 1\). So flat is <strong>transient</strong> – even though a return is very likely.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei jeder Rückkehr beginnt alles von vorn – wieder mit der Chance \(f = ${tex(F_FLAT)}\) auf eine weitere. Wie viele Besuche in flach gibt es im Mittel, den Start mitgezählt?</p>`,
          T`<p>At every return everything starts afresh – again with the chance \(f = ${tex(F_FLAT)}\) of one more. How many visits to flat are there on average, counting the start?</p>`),
        answer: VISITS,
        tol: INT,
        percentHint: false,
        hint: L(T`Jeder Besuch ist mit \(1 - f = ${tex(clean(1 - F_FLAT))}\) der letzte – wie beim Warten auf den ersten Erfolg.`, T`Each visit is the last one with \(1 - f = ${tex(clean(1 - F_FLAT))}\) – like waiting for the first success.`),
        mistakes: [
          { value: VISITS - 1, message: L('Das sind die Rückkehren. Mit dem Start ist es ein Besuch mehr.', 'Those are the returns. With the start there is one visit more.') },
          { value: F_FLAT, message: L('Das ist die Rückkehrwahrscheinlichkeit, keine Anzahl.', 'That is the return probability, not a number of visits.') },
          { value: clean(1 - F_FLAT), message: L('Das ist die Chance, dass nach einem Besuch keiner mehr folgt.', 'That is the chance that no further visit follows.') }
        ],
        explain: L(T`<p>Die Anzahl der Besuche ist geometrisch verteilt mit Erfolgswahrscheinlichkeit \(1 - f = ${tex(clean(1 - F_FLAT))}\) („Erfolg“ = kein weiterer Besuch). Im Mittel: \(\tfrac{1}{1 - f} = ${VISITS}\) Besuche. Transient heißt: endlich viele Besuche – aber nicht unbedingt wenige.</p>`,
          T`<p>The number of visits is geometric with success probability \(1 - f = ${tex(clean(1 - F_FLAT))}\) (“success” = no further visit). On average: \(\tfrac{1}{1 - f} = ${VISITS}\) visits. Transient means: finitely many visits – but not necessarily few.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe es: Jede Runde startet flach und läuft, bis der Stopp greift. Gezählt werden die Besuche in flach, der Start mitgezählt. Simuliere mindestens 300 Runden.</p>',
          '<p>Check it: every round starts flat and runs until the stop hits. The visits to flat are counted, the start included. Simulate at least 300 rounds.</p>'),
        widget: visitSim,
        explain: L('<p>Im Mittel etwa 10 Besuche – aber manche Runden haben nur einen, andere 30 und mehr.</p>', '<p>About 10 visits on average – but some rounds have only one, others 30 or more.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: Jede Runde startet das Inventar flach und läuft, bis der Stopp greift; gezählt wurden die Besuche in flach, der Start mitgezählt; die Rückkehrwahrscheinlichkeit für flach ist \(f = ${tex(F_FLAT)}\), im Mittel also \(\tfrac{1}{1 - f} = ${VISITS}\) Besuche.`,
          T`Simulation: every round starts the inventory flat and runs until the stop hits; the visits to flat were counted, the start included; the return probability of flat is \(f = ${tex(F_FLAT)}\), so \(\tfrac{1}{1 - f} = ${VISITS}\) visits on average.`),
        body: L('<p>Was zeigt die Simulation?</p>', '<p>What does the simulation show?</p>'),
        options: [
          { value: 'spread', label: L('Die Anzahl schwankt stark, im Mittel sind es etwa 10', 'The number varies a lot; on average it is about 10') },
          { value: 'exact', label: L('Fast jede Runde hat genau 10 Besuche', 'Almost every round has exactly 10 visits'), why: L('Schau aufs Histogramm: Die Anzahlen streuen von 1 bis weit über 20.', 'Look at the histogram: the numbers spread from 1 to well over 20.') },
          { value: 'forever', label: L('Manche Runden kehren unendlich oft zurück', 'Some rounds return infinitely often'), why: L('Jede Runde endete mit dem Stopp. Weil f < 1 ist, passiert das mit Wahrscheinlichkeit 1.', 'Every round ended with the stop. Because f < 1, this happens with probability 1.') }
        ],
        answer: 'spread',
        explain: L(T`<p>Wie bei der geometrischen Verteilung sind kleine Anzahlen am häufigsten, lange Serien kommen aber vor. Und jede Runde endet mit Wahrscheinlichkeit 1 – das ist die Bedeutung von \(f < 1\).</p>`,
          T`<p>As with the geometric distribution, small numbers are the most frequent, but long runs do occur. And every round ends with probability 1 – that is what \(f < 1\) means.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Eine Faustregel für Ketten mit endlich vielen Zuständen verbindet beide Lektionen. Welche Zustände sind rekurrent?</p>',
          '<p>A rule of thumb for chains with finitely many states links both lessons. Which states are recurrent?</p>'),
        options: [
          { value: 'closed', label: L('Genau die Zustände in abgeschlossenen Klassen', 'Exactly the states in closed classes') },
          { value: 'loop', label: L('Alle Zustände mit einer Schleife', 'All states with a loop'), why: L('„Wartet“ und „flach“ haben Schleifen und sind trotzdem transient.', '“Waiting” and “flat” have loops and are still transient.') },
          { value: 'big', label: L('Zustände mit großer Rückkehrchance, etwa über 0,8', 'States with a high chance of return, say above 0.8'), why: L('Flach kehrt mit 0,9 zurück und ist trotzdem transient. Rekurrent verlangt f = 1.', 'Flat returns with 0.9 and is still transient. Recurrent requires f = 1.') }
        ],
        answer: 'closed',
        explain: L('<p>Kann die Kette eine Klasse verlassen, tut sie es irgendwann – und kommt nie zurück: Diese Zustände sind transient. In einer abgeschlossenen Klasse einer endlichen Kette kehrt sie dagegen sicher zurück. In einer irreduziblen endlichen Kette sind also alle Zustände rekurrent. Auch der Stopp ist rekurrent: Er bleibt mit f = 1 bei sich.</p>',
          '<p>If the chain can leave a class, it eventually does – and never comes back: those states are transient. In a closed class of a finite chain, on the other hand, it surely comes back. So in an irreducible finite chain all states are recurrent. The stop is recurrent too: it stays with itself with f = 1.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Spread ist eng oder weit – oder der Handel wird ausgesetzt, für immer. Pro Sekunde:</p>' + HALT_TABLE + '<p>Wie groß ist die Rückkehrwahrscheinlichkeit für „eng“?</p>',
          '<p>A spread is narrow or wide – or trading is halted, for good. Per second:</p>' + HALT_TABLE + '<p>What is the return probability of “narrow”?</p>'),
        answer: F_NARROW,
        answerText: L('13/14 ≈ 0,929', '13/14 ≈ 0.929'),
        mistakes: [
          { value: HALT[0][0], message: L('Das ist nur die sofortige Rückkehr. Auch über „weit“ kommt der Spread oft zurück.', 'That is only the immediate return. The spread often comes back via “wide” too.') },
          { value: HALT_ESC, message: L('Das ist die Chance, von weit aus vor der Aussetzung eng zu werden. Dazu kommt das sofortige Engbleiben.', 'That is the chance of becoming narrow from wide before the halt. Staying narrow right away comes on top.') },
          { value: clean(HALT[0][0] + HALT[0][1] * HALT[1][0]), message: L('Bleibt der Spread weit, ist eine Rückkehr noch möglich: Rechne mit 0,6/(0,6 + 0,1).', 'If the spread stays wide, a return is still possible: use 0.6/(0.6 + 0.1).') },
          { value: clean(HALT[0][1] * HALT_ESC), message: L('Sofort eng zu bleiben zählt auch als Rückkehr.', 'Staying narrow right away also counts as a return.') }
        ],
        explain: L(T`<p>Von weit aus wird der Spread vor der Aussetzung eng mit \(\tfrac{${tex(0.6)}}{${tex(0.6)} + ${tex(0.1)}} = \tfrac67\). Also \(f = ${tex(0.5)} + ${tex(0.5)} \cdot \tfrac67 = \tfrac{13}{14} \approx ${tex(F_NARROW, 3)}\): „eng“ ist transient.</p>`,
          T`<p>From wide the spread turns narrow before the halt with \(\tfrac{${tex(0.6)}}{${tex(0.6)} + ${tex(0.1)}} = \tfrac67\). So \(f = ${tex(0.5)} + ${tex(0.5)} \cdot \tfrac67 = \tfrac{13}{14} \approx ${tex(F_NARROW, 3)}\): “narrow” is transient.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Dieselbe Kette: Wie viele Besuche in „eng“ gibt es im Mittel, den Start mitgezählt? Die Rückkehrwahrscheinlichkeit ist \(f = \tfrac{13}{14}\).</p>`,
          T`<p>The same chain: how many visits to “narrow” are there on average, counting the start? The return probability is \(f = \tfrac{13}{14}\).</p>`),
        answer: NARROW_VISITS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: NARROW_VISITS - 1, message: L('Das sind die Rückkehren. Mit dem Start ist es ein Besuch mehr.', 'Those are the returns. With the start there is one visit more.') },
          { value: 2, message: L('Das zählt nur das sofortige Engbleiben (1/(1 − 0,5)).', 'That only counts staying narrow right away (1/(1 − 0.5)).') }
        ],
        explain: L(T`<p>\(\tfrac{1}{1 - f} = \tfrac{1}{1/14} = ${NARROW_VISITS}\) Besuche im Mittel – endlich viele, wie bei jedem transienten Zustand.</p>`,
          T`<p>\(\tfrac{1}{1 - f} = \tfrac{1}{1/14} = ${NARROW_VISITS}\) visits on average – finitely many, as for every transient state.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: the stationary distribution ----------

  const PI_COUNTS = BOOK_PI.map((x) => Math.round(1000 * x));
  const flowsFor = (counts) => ({
    tn: Math.round(counts[0] * BOOK[0][1]),
    nt: Math.round(counts[1] * BOOK[1][0]),
    nd: Math.round(counts[1] * BOOK[1][2]),
    dn: Math.round(counts[2] * BOOK[2][1])
  });
  const PI_FLOW = flowsFor(PI_COUNTS);
  const FLOW_CASES = [[300, 400, 300], [0, 1000, 0], PI_COUNTS];
  const FLOW_A = flowsFor(FLOW_CASES[0]);
  const FLOW_B = flowsFor(FLOW_CASES[1]);
  const countLabel = (c) => c.join(' / ');
  const TICK_LABELS = [L('1 Tick', '1 tick'), L('2 Ticks', '2 ticks'), L('3 Ticks', '3 ticks')];
  const SPREAD3 = [[0.8, 0.2, 0], [0.4, 0.5, 0.1], [0, 0.3, 0.7]];
  const SPREAD3_PI = stationary(SPREAD3);
  // Cut ratios taken the wrong way round: pi2 = 2 pi1, pi3 = 3 pi2.
  const SPREAD3_WRONG = 1 / (1 + 2 + 6);
  const CLAIM = [0.3, 0.4, 0.3];
  const CLAIM_TN = clean(CLAIM[0] * BOOK[0][1]);
  const CLAIM_NT = clean(CLAIM[1] * BOOK[1][0]);
  const CLAIM_ND = clean(CLAIM[1] * BOOK[1][2]);
  const CLAIM_DN = clean(CLAIM[2] * BOOK[2][1]);
  const INV_BD = [[0.5, 0.5, 0], [0.3, 0.5, 0.2], [0, 0.5, 0.5]];
  const INV_BD_PI = stationary(INV_BD);
  const INV_BD_TABLE = matTable(INV_BD, [SHORT, FLAT, LONG]);
  const TRANS3 = [[0.5, 0.5, 0], [0.3, 0.7, 0], [0.2, 0.2, 0.6]];
  const TRANS3_PI = stationary(TRANS3);

  // Choose how 1000 books are spread; the arrows show how many books switch per minute.
  function flowWidget(el) {
    let idx = 0;
    const box = h('div');
    const out = h('p', { class: 'sim-stats' });
    const seg = SL.ui.segmented({
      label: L('1000 Bücher (dünn / normal / tief)', '1000 books (thin / normal / deep)'),
      options: FLOW_CASES.map((c, i) => ({ value: i, label: countLabel(c) })),
      value: idx,
      onChange: (v) => {
        idx = v;
        draw();
      }
    });
    el.append(seg.el, box, out);
    function draw() {
      const counts = FLOW_CASES[idx];
      const next = vecMat(counts, BOOK).map((x) => Math.round(x));
      clear(box);
      box.appendChild(diagram({
        w: 300,
        h: 96,
        nodes: BOOK_NODES,
        edges: edgesOf(BOOK, { noLoops: true, label: (i, j, x) => String(Math.round(counts[i] * x)) }),
        aria: BOOK_ARIA
      }));
      out.textContent = L('Jetzt: ', 'Now: ') + countLabel(counts) + L('; eine Minute später: ', '; one minute later: ') + countLabel(next) +
        (next.every((x, i) => x === counts[i]) ? L(' – unverändert!', ' – unchanged!') : '');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'sp5-stationaer',
    area: AREA,
    level: 5,
    order: 3,
    title: L('Die stationäre Verteilung', 'The stationary distribution'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>1000 Orderbücher folgen alle dieser Kette. Nach langer Zeit sind in jeder Minute etwa ' + PI_COUNTS[0] + ' dünn, ' + PI_COUNTS[1] + ' normal und ' + PI_COUNTS[2] + ' tief.</p><p>Wie viele Bücher springen im Mittel pro Minute von normal nach tief – verglichen mit tief nach normal?</p>',
          '<p>1000 order books all follow this chain. After a long time, in every minute about ' + PI_COUNTS[0] + ' are thin, ' + PI_COUNTS[1] + ' normal and ' + PI_COUNTS[2] + ' deep.</p><p>On average, how many books jump from normal to deep per minute – compared with deep to normal?</p>'),
        widget: bookDiagram,
        options: [
          { value: 'more', label: L('Mehr von normal nach tief – normal ist ja häufiger', 'More from normal to deep – normal is more common, after all'), why: L('Normal ist häufiger, aber ein tiefes Buch wird mit ' + num(BOOK[2][1]) + ' normal, ein normales nur mit ' + num(BOOK[1][2]) + ' tief.', 'Normal is more common, but a deep book turns normal with ' + num(BOOK[2][1]) + ', a normal one turns deep with only ' + num(BOOK[1][2]) + '.') },
          { value: 'fewer', label: L('Weniger von normal nach tief', 'Fewer from normal to deep'), why: L('Rechne nach: ' + PI_COUNTS[1] + ' · ' + num(BOOK[1][2]) + ' und ' + PI_COUNTS[2] + ' · ' + num(BOOK[2][1]) + '.', 'Work it out: ' + PI_COUNTS[1] + ' · ' + num(BOOK[1][2]) + ' and ' + PI_COUNTS[2] + ' · ' + num(BOOK[2][1]) + '.') },
          { value: 'same', label: L('Etwa gleich viele', 'About the same number'), why: L('Gutes Gespür – rechnen wir nach.', 'Good instinct – let’s check.') }
        ],
        explain: L(T`<p>\(${PI_COUNTS[1]} \cdot ${tex(BOOK[1][2])} = ${PI_FLOW.nd}\) Bücher wechseln von normal nach tief, \(${PI_COUNTS[2]} \cdot ${tex(BOOK[2][1])} = ${PI_FLOW.dn}\) von tief nach normal. Im Mittel gleicht sich der Verkehr genau aus.</p>`,
          T`<p>\(${PI_COUNTS[1]} \cdot ${tex(BOOK[1][2])} = ${PI_FLOW.nd}\) books switch from normal to deep, \(${PI_COUNTS[2]} \cdot ${tex(BOOK[2][1])} = ${PI_FLOW.dn}\) from deep to normal. On average the traffic balances exactly.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Und zwischen dünn und normal? Wie viele der ' + PI_COUNTS[0] + ' dünnen Bücher sind eine Minute später im Mittel normal?</p>',
          '<p>And between thin and normal? How many of the ' + PI_COUNTS[0] + ' thin books are normal one minute later on average?</p>'),
        widget: bookDiagram,
        answer: PI_FLOW.tn,
        tol: INT,
        percentHint: false,
        unit: L('Bücher', 'books'),
        mistakes: [
          { value: BOOK[0][1], message: L('Das ist die Wahrscheinlichkeit. Gefragt ist die Anzahl der Bücher.', 'That is the probability. The question asks for the number of books.') },
          { value: Math.round(PI_COUNTS[0] * BOOK[1][0]), message: L('0,2 gilt für normal → dünn. Von dünn nach normal geht es mit 0,5.', '0.2 is for normal → thin. From thin to normal it is 0.5.') }
        ],
        explain: L(T`<p>\(${PI_COUNTS[0]} \cdot ${tex(BOOK[0][1])} = ${PI_FLOW.tn}\) – und umgekehrt \(${PI_COUNTS[1]} \cdot ${tex(BOOK[1][0])} = ${PI_FLOW.nt}\) von normal nach dünn. Auch hier im Mittel gleich viele.</p>`,
          T`<p>\(${PI_COUNTS[0]} \cdot ${tex(BOOK[0][1])} = ${PI_FLOW.tn}\) – and the other way \(${PI_COUNTS[1]} \cdot ${tex(BOOK[1][0])} = ${PI_FLOW.nt}\) from normal to thin. Equal on average again.</p>`)
      },
      {
        type: 'choice',
        given: L('Etwa ' + PI_COUNTS[1] + ' Bücher sind normal; davon werden pro Minute im Mittel ' + pct(BOOK[1][0], 0) + ' dünn. Aus tief gibt es keinen direkten Übergang nach dünn.',
          'About ' + PI_COUNTS[1] + ' books are normal; of these, on average ' + pct(BOOK[1][0], 0) + ' turn thin each minute. There is no direct transition from deep to thin.'),
        body: L('<p>Jede Minute verlassen im Mittel ' + PI_FLOW.tn + ' Bücher den Zustand dünn. Warum sind es trotzdem immer etwa ' + PI_COUNTS[0] + ' dünne Bücher?</p>',
          '<p>Every minute ' + PI_FLOW.tn + ' books leave the state thin on average. Why are there still always about ' + PI_COUNTS[0] + ' thin books?</p>'),
        options: [
          { value: 'in', label: L('Weil im Mittel ebenso viele andere dünn werden: ' + PI_FLOW.nt, 'Because on average just as many others turn thin: ' + PI_FLOW.nt) },
          { value: 'none', label: L('Weil in Wahrheit kein Buch wechselt', 'Because in truth no book switches'), why: L('Doch: Jedes einzelne Buch springt weiter. Nur die Anzahlen bleiben ungefähr gleich.', 'They do: every single book keeps jumping. Only the counts stay about the same.') },
          { value: 'rare', label: L('Weil dünne Bücher selten sind', 'Because thin books are rare'), why: L('Selten allein reicht nicht. Es kommt darauf an, dass Zugang und Abgang gleich groß sind.', 'Being rare is not enough. What matters is that inflow and outflow are equal.') }
        ],
        answer: 'in',
        explain: L(T`<p>Eine Verteilung \(\pi\), die sich durch einen Schritt nicht ändert, \(\pi P = \pi\), heißt <strong>stationäre Verteilung</strong> der Kette – der Fixvektor aus Werkzeuge 8. Hier ist \(\pi = ${vecTex(BOOK_PI)}\). Die Bücher wechseln weiter; still steht nur die Verteilung. Die beobachteten Anzahlen schwanken leicht um ihre Mittelwerte.</p>`,
          T`<p>A distribution \(\pi\) that does not change in one step, \(\pi P = \pi\), is called a <strong>stationary distribution</strong> of the chain – the fixed vector from Toolkit 8. Here \(\pi = ${vecTex(BOOK_PI)}\). The books keep switching; only the distribution stands still. The observed counts vary slightly around their averages.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Wähle eine Verteilung der 1000 Bücher. Die Pfeile zeigen, wie viele Bücher im Mittel pro Minute wechseln. Bei welcher Verteilung gleichen sich die Ströme zwischen Nachbarn in beide Richtungen aus?</p>',
          '<p>Choose how the 1000 books are spread. The arrows show how many books switch per minute on average. For which spread do the flows between neighbours balance in both directions?</p>'),
        widget: flowWidget,
        options: [
          { value: 'a', label: countLabel(FLOW_CASES[0]), why: L('Von dünn nach normal wechseln ' + FLOW_A.tn + ', zurück nur ' + FLOW_A.nt + ': Die Zahl der dünnen Bücher sinkt.', FLOW_A.tn + ' switch from thin to normal, only ' + FLOW_A.nt + ' back: the number of thin books falls.') },
          { value: 'b', label: countLabel(FLOW_CASES[1]), why: L('Aus normal fließen ' + FLOW_B.nt + ' nach dünn und ' + FLOW_B.nd + ' nach tief, aber nichts zurück.', FLOW_B.nt + ' flow from normal to thin and ' + FLOW_B.nd + ' to deep, but nothing flows back.') },
          { value: 'c', label: countLabel(FLOW_CASES[2]) }
        ],
        answer: 'c',
        layout: 'grid',
        explain: L(T`<p>Nur bei \(\pi\) stimmen die Ströme über <em>jede</em> Grenze: \(\pi_i P_{ij} = \pi_j P_{ji}\) für Nachbarn \(i\) und \(j\). Bei Ketten, die nur zu Nachbarn springen, ist das eine Abkürzung zur stationären Verteilung.</p>`,
          T`<p>Only at \(\pi\) do the flows across <em>every</em> border match: \(\pi_i P_{ij} = \pi_j P_{ji}\) for neighbours \(i\) and \(j\). For chains that only jump to neighbours, this is a shortcut to the stationary distribution.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein anderes Buch wird von dünn aus mit ${num(0.4)} normal und von normal aus mit ${num(0.1)} dünn. Wie viel Mal so groß wie \(\pi_1\) (dünn) ist im Gleichgewicht \(\pi_2\) (normal)?</p>`,
          T`<p>Another book turns from thin to normal with ${num(0.4)} and from normal to thin with ${num(0.1)}. In equilibrium, how many times as large as \(\pi_1\) (thin) is \(\pi_2\) (normal)?</p>`),
        answer: 4,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0.25, message: L('Umgekehrt: Wer leicht hineinkommt (0,4) und schwer wieder heraus (0,1), ist häufig.', 'The other way round: a state that is easy to enter (0.4) and hard to leave (0.1) is common.') }
        ],
        scaffold: {
          body: L('<p>Welche Gleichung sagt „Strom dünn → normal = Strom normal → dünn“?</p>', '<p>Which equation says “flow thin → normal = flow normal → thin”?</p>'),
          options: [
            { value: 'ok', label: T`\(\pi_1 \cdot ${tex(0.4)} = \pi_2 \cdot ${tex(0.1)}\)` },
            { value: 'swap', label: T`\(\pi_1 \cdot ${tex(0.1)} = \pi_2 \cdot ${tex(0.4)}\)`, why: L(T`Der Strom von dünn nach normal ist (Anteil dünn) mal (Chance dünn → normal) \(= \pi_1 \cdot ${tex(0.4)}\).`, T`The flow from thin to normal is (share thin) times (chance thin → normal) \(= \pi_1 \cdot ${tex(0.4)}\).`) },
            { value: 'sum', label: T`\(\pi_1 + \pi_2 = ${tex(0.4)} + ${tex(0.1)}\)`, why: L('Ein Strom ist ein Anteil mal eine Übergangswahrscheinlichkeit.', 'A flow is a share times a transition probability.') }
          ],
          answer: 'ok',
          explain: L(T`Also \(\pi_2 = \tfrac{${tex(0.4)}}{${tex(0.1)}}\,\pi_1\).`, T`So \(\pi_2 = \tfrac{${tex(0.4)}}{${tex(0.1)}}\,\pi_1\).`)
        },
        explain: L(T`<p>\(\pi_2 = \tfrac{${tex(0.4)}}{${tex(0.1)}}\,\pi_1 = 4\pi_1\). Faustregel: Ein Zustand, in den man leicht hineinkommt und aus dem man schwer herauskommt, ist häufig.</p>`,
          T`<p>\(\pi_2 = \tfrac{${tex(0.4)}}{${tex(0.1)}}\,\pi_1 = 4\pi_1\). Rule of thumb: a state that is easy to enter and hard to leave is common.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Der Spread einer Aktie ist 1, 2 oder 3 Ticks und ändert sich pro Sekunde um höchstens einen Tick:</p>' + matTable(SPREAD3, TICK_LABELS) + T`<p>Wie groß ist \(\pi_1\), die stationäre Wahrscheinlichkeit für 1 Tick?</p>`,
          '<p>The spread of a share is 1, 2 or 3 ticks and changes by at most one tick per second:</p>' + matTable(SPREAD3, TICK_LABELS) + T`<p>What is \(\pi_1\), the stationary probability of 1 tick?</p>`),
        answer: SPREAD3_PI[0],
        mistakes: distinct(SPREAD3_PI[0], [
          { value: 1 / 3, message: L('Gleich verteilt ist der Spread nicht – nutze die Ströme über die beiden Grenzen.', 'The spread is not evenly spread – use the flows across the two borders.') },
          { value: SPREAD3_PI[1], message: L(T`Das ist \(\pi_2\).`, T`That is \(\pi_2\).`) },
          { value: SPREAD3_PI[2], message: L(T`Das ist \(\pi_3\).`, T`That is \(\pi_3\).`) },
          { value: SPREAD3_WRONG, message: L(T`Die Verhältnisse stehen falsch herum: Aus \(\pi_1 \cdot ${tex(0.2)} = \pi_2 \cdot ${tex(0.4)}\) folgt \(\pi_2 = \tfrac12\pi_1\).`, T`The ratios are upside down: \(\pi_1 \cdot ${tex(0.2)} = \pi_2 \cdot ${tex(0.4)}\) gives \(\pi_2 = \tfrac12\pi_1\).`) }
        ]),
        scaffold: {
          body: L(T`<p>Drücke \(\pi_2\) durch \(\pi_1\) aus. Was gilt?</p>`, T`<p>Express \(\pi_2\) in terms of \(\pi_1\). What holds?</p>`),
          options: [
            { value: 'half', label: T`\(\pi_2 = \tfrac12\,\pi_1\)` },
            { value: 'two', label: T`\(\pi_2 = 2\,\pi_1\)`, why: L(T`Strom 1 → 2 ist \(\pi_1 \cdot ${tex(0.2)}\), Strom 2 → 1 ist \(\pi_2 \cdot ${tex(0.4)}\). Setz beide gleich.`, T`Flow 1 → 2 is \(\pi_1 \cdot ${tex(0.2)}\), flow 2 → 1 is \(\pi_2 \cdot ${tex(0.4)}\). Set them equal.`) },
            { value: 'p', label: T`\(\pi_2 = ${tex(0.2)}\,\pi_1\)`, why: L(T`Auch der Rückstrom \(\pi_2 \cdot ${tex(0.4)}\) gehört in die Gleichung.`, T`The flow back, \(\pi_2 \cdot ${tex(0.4)}\), belongs in the equation too.`) }
          ],
          answer: 'half',
          explain: L(T`\(\pi_1 \cdot ${tex(0.2)} = \pi_2 \cdot ${tex(0.4)}\), also \(\pi_2 = \tfrac12\pi_1\). Ebenso \(\pi_3 = \tfrac{${tex(0.1)}}{${tex(0.3)}}\,\pi_2\).`, T`\(\pi_1 \cdot ${tex(0.2)} = \pi_2 \cdot ${tex(0.4)}\), so \(\pi_2 = \tfrac12\pi_1\). Likewise \(\pi_3 = \tfrac{${tex(0.1)}}{${tex(0.3)}}\,\pi_2\).`)
        },
        explain: L(T`<p>\(\pi_2 = \tfrac{${tex(0.2)}}{${tex(0.4)}}\,\pi_1 = \tfrac12\pi_1\) und \(\pi_3 = \tfrac{${tex(0.1)}}{${tex(0.3)}}\,\pi_2 = \tfrac16\pi_1\). Summe: \(\pi_1\,(1 + \tfrac12 + \tfrac16) = \tfrac53\,\pi_1 = 1\), also \(\pi = ${vecTex(SPREAD3_PI)}\).</p>`,
          T`<p>\(\pi_2 = \tfrac{${tex(0.2)}}{${tex(0.4)}}\,\pi_1 = \tfrac12\pi_1\) and \(\pi_3 = \tfrac{${tex(0.1)}}{${tex(0.3)}}\,\pi_2 = \tfrac16\pi_1\). Sum: \(\pi_1\,(1 + \tfrac12 + \tfrac16) = \tfrac53\,\pi_1 = 1\), so \(\pi = ${vecTex(SPREAD3_PI)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Kollege behauptet: Für das Orderbuch ist \(${vecTex(CLAIM)}\) stationär. Prüfe die Grenze dünn | normal. Hat er recht?</p>`,
          T`<p>A colleague claims: for the order book, \(${vecTex(CLAIM)}\) is stationary. Check the border thin | normal. Is the claim right?</p>`),
        widget: bookDiagram,
        options: [
          { value: 'no', label: L(T`Nein: \(${tex(CLAIM[0])} \cdot ${tex(BOOK[0][1])} = ${tex(CLAIM_TN)}\), aber \(${tex(CLAIM[1])} \cdot ${tex(BOOK[1][0])} = ${tex(CLAIM_NT)}\)`, T`No: \(${tex(CLAIM[0])} \cdot ${tex(BOOK[0][1])} = ${tex(CLAIM_TN)}\), but \(${tex(CLAIM[1])} \cdot ${tex(BOOK[1][0])} = ${tex(CLAIM_NT)}\)`) },
          { value: 'sum', label: L('Ja – die Summe ist 1', 'Yes – the sum is 1'), why: L('Summe 1 macht nur einen Wahrscheinlichkeitsvektor. Stationär verlangt zusätzlich ausgeglichene Ströme.', 'A sum of 1 only makes a probability vector. Stationary also requires balanced flows.') },
          { value: 'nd', label: L('Ja – zwischen normal und tief stimmt es', 'Yes – between normal and deep it works'), why: L(T`Nicht einmal dort: \(${tex(CLAIM[1])} \cdot ${tex(BOOK[1][2])} = ${tex(CLAIM_ND)}\) gegen \(${tex(CLAIM[2])} \cdot ${tex(BOOK[2][1])} = ${tex(CLAIM_DN)}\).`, T`Not even there: \(${tex(CLAIM[1])} \cdot ${tex(BOOK[1][2])} = ${tex(CLAIM_ND)}\) against \(${tex(CLAIM[2])} \cdot ${tex(BOOK[2][1])} = ${tex(CLAIM_DN)}\).`) }
        ],
        answer: 'no',
        explain: L(T`<p>Unter seinem Vektor flössen mehr Bücher aus dünn heraus als hinein. Die stationäre Verteilung ist \(${vecTex(BOOK_PI)}\) – und für eine irreduzible Kette mit endlich vielen Zuständen gibt es genau eine.</p>`,
          T`<p>Under his vector more books would flow out of thin than into it. The stationary distribution is \(${vecTex(BOOK_PI)}\) – and an irreducible chain with finitely many states has exactly one.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Und eine Kette, die nicht irreduzibel ist? Welche Vektoren (wartet, ausgeführt, storniert) sind für die Limit-Order stationär?</p>',
          '<p>And a chain that is not irreducible? Which vectors (waiting, filled, cancelled) are stationary for the limit order?</p>'),
        widget: orderDiagram,
        options: [
          { value: 'f', label: L(T`nur \(${vecTex([0, 1, 0])}\)`, T`only \(${vecTex([0, 1, 0])}\)`), why: L(T`Auch \(${vecTex([0, 0, 1])}\) ändert sich nicht: Eine stornierte Order bleibt storniert.`, T`\(${vecTex([0, 0, 1])}\) does not change either: a cancelled order stays cancelled.`) },
          { value: 'mix', label: L(T`\(${vecTex([0, 1, 0])}\), \(${vecTex([0, 0, 1])}\) und jede Mischung davon`, T`\(${vecTex([0, 1, 0])}\), \(${vecTex([0, 0, 1])}\) and every mixture of them`) },
          { value: 'w', label: T`\(${vecTex([1, 0, 0])}\)`, why: L(T`Eine wartende Order bleibt nur mit \(${tex(ORDER[0][0])}\) wartend: \(${vecTex([1, 0, 0])}\,P = ${vecTex(ORDER[0])}\).`, T`A waiting order only keeps waiting with \(${tex(ORDER[0][0])}\): \(${vecTex([1, 0, 0])}\,P = ${vecTex(ORDER[0])}\).`) }
        ],
        answer: 'mix',
        explain: L(T`<p>Mit zwei abgeschlossenen Klassen gibt es unendlich viele stationäre Verteilungen, etwa auch \(${vecTex([0, 0.5, 0.5])}\). Eindeutig ist \(\pi\), wenn die endliche Kette irreduzibel ist – dann sind auch alle \(\pi_i > 0\).</p>`,
          T`<p>With two closed classes there are infinitely many stationary distributions, for example \(${vecTex([0, 0.5, 0.5])}\) as well. \(\pi\) is unique when the finite chain is irreducible – and then all \(\pi_i > 0\).</p>`)
      },
      {
        type: 'choice',
        given: L('Limit-Order mit den Zuständen wartet, ausgeführt, storniert: pro Sekunde wartet sie mit ' + num(ORDER[0][0]) + ' weiter, wird mit ' + num(ORDER[0][1]) + ' ausgeführt oder mit ' + num(ORDER[0][2]) + ' storniert; ausgeführt oder storniert bleibt sie für immer.',
          'Limit order with the states waiting, filled, cancelled: each second it keeps waiting with ' + num(ORDER[0][0]) + ', is filled with ' + num(ORDER[0][1]) + ' or is cancelled with ' + num(ORDER[0][2]) + '; once filled or cancelled, it stays that way for ever.'),
        body: L(T`<p>In jeder stationären Verteilung der Order ist \(\pi_1 = 0\), der Anteil für „wartet“. Warum?</p>`,
          T`<p>In every stationary distribution of the order, \(\pi_1 = 0\), the share of “waiting”. Why?</p>`),
        options: [
          { value: 'trans', label: L('Weil „wartet“ transient ist: Auf lange Sicht ist die Kette nicht mehr dort', 'Because “waiting” is transient: in the long run the chain is no longer there') },
          { value: 'start', label: L('Weil die Order dort startet', 'Because the order starts there'), why: L('Wo die Kette startet, spielt für π keine Rolle. π beschreibt, was sich durch einen Schritt nicht mehr ändert.', 'Where the chain starts plays no role for π. π describes what no longer changes in one step.') },
          { value: 'loop', label: L('Weil „wartet“ keine Schleife hat', 'Because “waiting” has no loop'), why: L(T`„Wartet“ hat eine Schleife mit \(${tex(ORDER[0][0])}\).`, T`“Waiting” has a loop with \(${tex(ORDER[0][0])}\).`) }
        ],
        answer: 'trans',
        explain: L(T`<p>Transiente Zustände bekommen in jeder stationären Verteilung das Gewicht 0: Ihre Masse fließt ab und kommt nie zurück. Beim Inventar mit Stopp ist deshalb \(\pi = ${vecTex([0, 0, 0, 1])}\).</p>`,
          T`<p>Transient states get weight 0 in every stationary distribution: their mass drains away and never comes back. That is why \(\pi = ${vecTex([0, 0, 0, 1])}\) for the inventory with the stop.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Das Inventar eines Market Makers, pro Minute:</p>' + INV_BD_TABLE + '<p>Wie groß ist die stationäre Wahrscheinlichkeit für long?</p>',
          '<p>A market maker’s inventory, per minute:</p>' + INV_BD_TABLE + '<p>What is the stationary probability of long?</p>'),
        answer: INV_BD_PI[2],
        mistakes: distinct(INV_BD_PI[2], [
          { value: 1 / 3, message: L('Gleich verteilt ist das Inventar nicht – nutze die Ströme über die Grenzen.', 'The inventory is not evenly spread – use the flows across the borders.') },
          { value: INV_BD_PI[0], message: L('Das ist die Wahrscheinlichkeit für short.', 'That is the probability of short.') },
          { value: INV_BD_PI[1], message: L('Das ist die Wahrscheinlichkeit für flach.', 'That is the probability of flat.') },
          { value: clean(INV_BD[1][2] / INV_BD[2][1]), message: L('Das ist nur das Verhältnis von long zu flach. Es fehlt noch die Normierung auf Summe 1.', 'That is only the ratio of long to flat. The scaling to a sum of 1 is still missing.') }
        ]),
        explain: L(T`<p>\(\pi_2 = \tfrac{${tex(0.5)}}{${tex(0.3)}}\,\pi_1 = \tfrac53\pi_1\) und \(\pi_3 = \tfrac{${tex(0.2)}}{${tex(0.5)}}\,\pi_2 = \tfrac23\pi_1\). Summe: \(\tfrac{10}{3}\,\pi_1 = 1\), also \(\pi = ${vecTex(INV_BD_PI)}\).</p>`,
          T`<p>\(\pi_2 = \tfrac{${tex(0.5)}}{${tex(0.3)}}\,\pi_1 = \tfrac53\pi_1\) and \(\pi_3 = \tfrac{${tex(0.2)}}{${tex(0.5)}}\,\pi_2 = \tfrac23\pi_1\). Sum: \(\tfrac{10}{3}\,\pi_1 = 1\), so \(\pi = ${vecTex(INV_BD_PI)}\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Welche Verteilung ist für diese Kette stationär?</p>\[P = ${matTex(TRANS3)}\]`, T`<p>Which distribution is stationary for this chain?</p>\[P = ${matTex(TRANS3)}\]`),
        options: [
          { value: 'ok', label: T`\(${vecTex(TRANS3_PI)}\)` },
          { value: 'all', label: T`\(${vecTex([0.3, 0.5, 0.2])}\)`, why: L('Zustand 3 ist transient: Von 1 und 2 aus führt kein Weg nach 3. Er bekommt das Gewicht 0.', 'State 3 is transient: no path leads to 3 from 1 or 2. It gets weight 0.') },
          { value: 'eq', label: T`\(\left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)\)`, why: L('Zustand 3 wird verlassen und nie wieder betreten – er kann kein Drittel bekommen.', 'State 3 is left and never entered again – it cannot get a third.') }
        ],
        answer: 'ok',
        explain: L(T`<p>\(\{1, 2\}\) ist abgeschlossen, 3 ist transient: \(\pi_3 = 0\). Über die Grenze 1 | 2: \(\pi_1 \cdot ${tex(0.5)} = \pi_2 \cdot ${tex(0.3)}\), also \(\pi_2 = \tfrac53\pi_1\) und \(\pi = ${vecTex(TRANS3_PI)}\).</p>`,
          T`<p>\(\{1, 2\}\) is closed, 3 is transient: \(\pi_3 = 0\). Across the border 1 | 2: \(\pi_1 \cdot ${tex(0.5)} = \pi_2 \cdot ${tex(0.3)}\), so \(\pi_2 = \tfrac53\pi_1\) and \(\pi = ${vecTex(TRANS3_PI)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4: convergence to equilibrium ----------

  const KAC_THIN = Math.round(1 / BOOK_PI[0]);
  // Largest gap between the three starting rows of P^n for n = 12.
  const STARTS_N = 12;
  function startGap(P, n) {
    const M = matPow(P, n);
    return Math.max(...M[0].map((_, k) => Math.max(...M.map((r) => r[k])) - Math.min(...M.map((r) => r[k]))));
  }
  const GAP12 = startGap(BOOK, STARTS_N);
  const SP4 = [[0.9, 0.1], [0.3, 0.7]];
  const SP4_PI = stationary(SP4);
  const SP4_RET = Math.round(1 / SP4_PI[1]);
  const CONV_A = [[0, 1], [1, 0]];
  const CONV_B = [[1, 0, 0], [0.2, 0.6, 0.2], [0, 0, 1]];
  const CONV_C = [[0.5, 0.5], [0.2, 0.8]];

  // One book minute by minute: running shares of time in each state, with π dashed.
  function longRunSim(el, api) {
    const GOAL = 3000;
    const MAX = 30000;
    let start = 0;
    let state;
    let n;
    let counts;
    let hist;
    let total = 0;
    const chartEl = h('div', { class: 'chart-wrap' });
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({
      label: L('Start', 'Start'),
      options: BOOK_LABELS.map((s, i) => ({ value: i, label: s })),
      value: 0,
      onChange: (v) => {
        start = v;
        reset();
      }
    });
    el.append(seg.el,
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1000 Minuten', '1000 minutes'), () => run(1000), 'btn-primary'),
        SL.ui.button(L('100 Minuten', '100 minutes'), () => run(100))),
      chartEl,
      SL.ui.legend(BOOK_LABELS.map((s, i) => ({ cls: COLS[i], label: s })).concat([{ cls: 'c-muted', label: L('gestrichelt: π', 'dashed: π') }])),
      tableEl, goal);

    function reset() {
      state = start;
      n = 1;
      counts = [0, 0, 0];
      counts[start] = 1;
      hist = [[1].concat(counts.slice())];
      draw();
    }

    function run(m) {
      for (let k = 0; k < m && n < MAX; k += 1) {
        state = stepFrom(api.rng, BOOK[state]);
        counts[state] += 1;
        n += 1;
        hist.push([n].concat(counts.slice()));
      }
      total += m;
      draw();
      if (total >= GOAL) api.done();
    }

    function draw() {
      clear(chartEl);
      const c = SL.Chart(chartEl, { x: [0, Math.max(100, n)], y: [0, 1], height: 190, xLabel: L('Minuten', 'minutes'), yLabel: L('Zeitanteil', 'share of time'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => num(v, 2) });
      BOOK_PI.forEach((v, i) => c.hline(v, { cls: COLS[i] }));
      const stride = Math.max(1, Math.ceil(hist.length / 300));
      const sample = hist.filter((_, k) => k % stride === 0 || k === hist.length - 1);
      [0, 1, 2].forEach((i) => c.line(sample.map((r) => [r[0], r[i + 1] / r[0]]), { cls: COLS[i] }));
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable([L('Zustand', 'state'), L('Minuten', 'minutes'), L('Anteil', 'share'), 'π'],
        BOOK_LABELS.map((s, i) => [s, String(counts[i]), num(counts[i] / n, 3), num(BOOK_PI[i], 2)])));
      goal.textContent = total >= GOAL
        ? L('Ziel erreicht. Probier auch einen anderen Start.', 'Goal reached. Try another start too.')
        : L('Simuliere mindestens ' + GOAL + ' Minuten.', 'Simulate at least ' + GOAL + ' minutes.');
    }
    reset();
  }

  // Slider n: the distribution after n minutes for each of the three starts, with π as short lines.
  function startsWidget(el) {
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Minute n', 'Minute n'), min: 0, max: 15, step: 1, value: 0, format: (v) => String(v), onInput: draw });
    el.append(s.el, box,
      SL.ui.legend(BOOK_LABELS.map((lab, i) => ({ cls: COLS[i], label: L('Start ', 'start ') + lab })).concat([{ cls: 'c-muted', label: L('Strich: π', 'line: π') }])),
      out);
    function draw(v) {
      const n = Math.round(v);
      const M = matPow(BOOK, n);
      clear(box);
      const c = SL.Chart(box, { x: [0.4, 3.6], y: [0, 1], height: 190, xTicks: [1, 2, 3], xFormat: (t) => BOOK_LABELS[t - 1] || '', yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (y) => num(y, 2) });
      const OFF = [-0.26, 0, 0.26];
      M.forEach((row, i) => c.bars(row.map((y, k) => ({ x: k + 1 + OFF[i], y })), { cls: COLS[i], width: 0.24 }));
      c.segments(BOOK_PI.map((y, k) => ({ x1: k + 0.58, x2: k + 1.42, y, cls: 'c-muted' })));
      out.textContent = L('Minute ' + n + ': größter Unterschied zwischen den Starts ', 'Minute ' + n + ': largest difference between the starts ') + num(startGap(BOOK, n), 3);
    }
    draw(0);
  }

  // p_n for the one-fill-per-minute inventory, optionally with pauses (s = 0.2), plus the running mean.
  function rhythmSim(el, api) {
    const GOAL = 8;
    const MAX = 30;
    let s = 0;
    let hist;
    let steps = 0;
    const diagBox = h('div');
    const chartEl = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({
      label: L('Fills', 'Fills'),
      options: [{ value: 0, label: L('jede Minute einer', 'one every minute') }, { value: 0.2, label: L('manchmal keiner (' + num(0.2) + ')', 'sometimes none (' + num(0.2) + ')') }],
      value: 0,
      onChange: (v) => {
        s = v;
        reset();
      }
    });
    el.append(seg.el, diagBox,
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('Nächste Minute', 'Next minute'), step, 'btn-primary'),
        SL.ui.button(L('Von vorn', 'Start again'), () => reset())),
      chartEl,
      SL.ui.legend([
        { cls: 'c-emp', label: L('P(flach in Minute n)', 'P(flat in minute n)') },
        { cls: 'c-alt', label: L('Mittel bis n (Zeitanteil)', 'mean up to n (share of time)') },
        { cls: 'c-theory', label: L('gestrichelt: π_flach = ', 'dashed: π_flat = ') + num(FLIP_PI[1]) }
      ]),
      out, goal);

    function reset() {
      hist = [[0, 1, 0]];
      clear(diagBox);
      diagBox.appendChild(flipDiagramEl(s));
      draw();
    }

    function step() {
      if (hist.length - 1 >= MAX) {
        goal.textContent = L('Ende des Bildes erreicht – starte neu oder schalte um.', 'End of the picture reached – start again or switch.');
        return;
      }
      hist.push(vecMat(hist[hist.length - 1], lazy(FLIP, s)));
      steps += 1;
      draw();
      if (steps >= GOAL) api.done();
    }

    function draw() {
      const n = hist.length - 1;
      clear(chartEl);
      const c = SL.Chart(chartEl, { x: [0, Math.max(12, n)], y: [0, 1.05], height: 180, integerX: true, xLabel: L('Minute n', 'minute n'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (y) => num(y, 2) });
      c.hline(FLIP_PI[1], { cls: 'c-theory' });
      const pts = hist.map((p, k) => [k, p[1]]);
      let acc = 0;
      const avg = hist.map((p, k) => {
        acc += p[1];
        return [k, acc / (k + 1)];
      });
      c.line(pts, { cls: 'c-emp' }).dots(pts, { cls: 'c-emp', r: 3 });
      c.line(avg, { cls: 'c-alt' });
      out.textContent = L('Minute ', 'Minute ') + n + ': P(' + FLAT + ') = ' + num(pts[n][1], 3) + '; ' +
        L('erwarteter Anteil flacher Minuten bis hier: ', 'expected share of flat minutes so far: ') + num(avg[n][1], 3);
      goal.textContent = steps >= GOAL
        ? L('Gut. Vergleiche beide Einstellungen.', 'Good. Compare both settings.')
        : L('Noch ' + (GOAL - steps) + (GOAL - steps === 1 ? ' Schritt.' : ' Schritte.'), (GOAL - steps) + (GOAL - steps === 1 ? ' more step.' : ' more steps.'));
    }
    reset();
  }

  // Fixed values of the rhythm widget with a fill every minute, start flat: P(flat in minute n) and,
  // like its green curve, the expected share of flat minutes 0 to n.
  const FLIP_FLAT = (n) => iterate([0, 1, 0], FLIP, n)[1];
  const FLIP_SHARE = (n) => Array.from({ length: n + 1 }, (_, k) => FLIP_FLAT(k)).reduce((a, b) => a + b, 0) / (n + 1);
  const FLIP_GIVEN = L(T`Start flach, genau ein Fill pro Minute; berechnete Werte, gerundet, wobei der Zeitanteil die Minuten 0 bis \(n\) umfasst:`,
    T`Start flat, exactly one fill per minute; calculated values, rounded, where the share of time covers minutes 0 to \(n\):`)
    + givenTable([T`\(n\)`, L(T`\(P(\text{flach in Minute } n)\)`, T`\(P(\text{flat in minute } n)\)`), L('Anteil flacher Minuten', 'Share of flat minutes')],
      [1, 2, 3, 4, 7, 8].map((n) => [String(n), num(FLIP_FLAT(n), 4), num(FLIP_SHARE(n), 4)]));

  SL.registerCardLesson({
    id: 'sp5-konvergenz',
    area: AREA,
    level: 5,
    order: 4,
    title: L('Konvergenz ins Gleichgewicht', 'Convergence to equilibrium'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>\(\pi = ${vecTex(BOOK_PI)}\) beschreibt 1000 Orderbücher in einer Minute. Du beobachtest aber nur <strong>ein</strong> Buch, einen langen Handelstag lang. In welchem Anteil der Minuten ist es dünn?</p>`,
          T`<p>\(\pi = ${vecTex(BOOK_PI)}\) describes 1000 order books in one minute. But you watch only <strong>one</strong> book, for a long trading day. In what share of the minutes is it thin?</p>`),
        widget: bookDiagram,
        options: [
          { value: 'pi', label: L('Etwa ' + pct(BOOK_PI[0], 0) + ' – wie π sagt', 'About ' + pct(BOOK_PI[0], 0) + ' – as π says'), why: L('Ein guter Tipp – die Simulation prüft ihn.', 'A good guess – the simulation will test it.') },
          { value: 'start', label: L('Das hängt vor allem davon ab, wie es morgens startet', 'It depends mainly on how it starts in the morning'), why: L('Am Anfang ja. Ob das über einen ganzen Tag so bleibt, zeigt die Simulation.', 'At first, yes. Whether that lasts a whole day, the simulation will show.') },
          { value: 'none', label: L('Es gibt keinen festen Anteil', 'There is no fixed share'), why: L('Mal sehen, ob sich der Anteil einpendelt.', 'Let’s see whether the share settles.') }
        ],
        explain: L('<p>Probier es aus.</p>', '<p>Try it out.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Ein einzelnes Buch, Minute für Minute. Die Kurven zeigen, welcher Anteil der bisherigen Minuten dünn, normal und tief war; gestrichelt: π. Simuliere mindestens 3000 Minuten und probier verschiedene Starts.</p>',
          '<p>A single book, minute by minute. The curves show what share of the minutes so far was thin, normal and deep; dashed: π. Simulate at least 3000 minutes and try different starts.</p>'),
        widget: longRunSim,
        explain: L('<p>Anfangs schwanken die Anteile stark und hängen vom Start ab. Mit der Zeit nähern sie sich π – von jedem Start aus.</p>', '<p>At first the shares swing a lot and depend on the start. Over time they approach π – from every start.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: ein einzelnes Orderbuch (dünn, normal, tief) wechselt Minute für Minute nach der Kette mit \(\pi = ${vecTex(BOOK_PI)}\), mindestens 3000 Minuten lang und von verschiedenen Starts aus; verfolgt wurde der Anteil der bisherigen Minuten in jedem Zustand.`,
          T`Simulation: a single order book (thin, normal, deep) switches minute by minute according to the chain with \(\pi = ${vecTex(BOOK_PI)}\), for at least 3000 minutes and from different starts; the share of the minutes so far in each state was tracked.`),
        body: L('<p>Was hast du beobachtet?</p>', '<p>What did you observe?</p>'),
        options: [
          { value: 'pi', label: L('Die Zeitanteile nähern sich π, egal wo das Buch startet', 'The shares of time approach π, wherever the book starts') },
          { value: 'start', label: L('Die Anteile hängen dauerhaft vom Start ab', 'The shares depend on the start for good'), why: L('Am Anfang ja – nach einigen tausend Minuten liegen sie von jedem Start aus nahe bei π.', 'At first, yes – after a few thousand minutes they are close to π from every start.') },
          { value: 'exact', label: L('Die Anteile treffen π schon nach wenigen Minuten genau', 'The shares hit π exactly after just a few minutes'), why: L('Nach wenigen Minuten weichen sie oft noch deutlich ab. Erst auf lange Sicht kommen sie heran.', 'After a few minutes they are often still well off. Only in the long run do they get close.') }
        ],
        answer: 'pi',
        explain: L(T`<p>Für eine irreduzible Kette mit endlich vielen Zuständen gilt: Der <strong>Anteil der Zeit</strong> im Zustand \(j\) strebt gegen \(\pi_j\) – von jedem Start aus. π beschreibt also auch ein einzelnes Buch über lange Zeit: In rund ${pct(BOOK_PI[0], 0)} der Minuten eines langen Zeitraums ist es dünn.</p>`,
          T`<p>For an irreducible chain with finitely many states, the <strong>share of time</strong> in state \(j\) tends to \(\pi_j\) – from every start. So π also describes a single book over a long time: in about ${pct(BOOK_PI[0], 0)} of the minutes of a long period it is thin.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Auf lange Sicht ist das Buch in ' + pct(BOOK_PI[0], 0) + ' der Minuten dünn. Wie viele Minuten vergehen im Mittel von einer dünnen Minute bis zur nächsten?</p>',
          '<p>In the long run the book is thin in ' + pct(BOOK_PI[0], 0) + ' of the minutes. On average, how many minutes pass from one thin minute to the next?</p>'),
        answer: KAC_THIN,
        tol: INT,
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: BOOK_PI[0], message: L('Das ist der Anteil, keine Zeit.', 'That is the share, not a time.') },
          { value: KAC_THIN - 1, message: L('So viele nicht-dünne Minuten liegen im Mittel dazwischen. Gefragt ist der Abstand von einer dünnen Minute bis zur nächsten.', 'That many non-thin minutes lie in between on average. The question asks for the gap from one thin minute to the next.') }
        ],
        scaffold: {
          body: L('<p>Denk an 1000 Minuten. In wie vielen davon ist das Buch dünn?</p>', '<p>Think of 1000 minutes. In how many of them is the book thin?</p>'),
          options: [
            { value: 200, label: '200' },
            { value: 20, label: '20', why: L(pct(BOOK_PI[0], 0) + ' von 1000 sind 200.', pct(BOOK_PI[0], 0) + ' of 1000 is 200.') },
            { value: 800, label: '800', why: L('So viele Minuten ist es <em>nicht</em> dünn.', 'That is how many minutes it is <em>not</em> thin.') }
          ],
          answer: 200,
          explain: L('200 dünne Minuten teilen die 1000 Minuten in 200 Abstände.', '200 thin minutes split the 1000 minutes into 200 gaps.')
        },
        explain: L(T`<p>\(\tfrac{1000}{200} = \tfrac{1}{\pi_1} = ${KAC_THIN}\) Minuten. Allgemein ist die <strong>mittlere Rückkehrzeit</strong> zu einem Zustand \(j\) gleich \(1/\pi_j\): Seltene Zustände kommen selten wieder.</p>`,
          T`<p>\(\tfrac{1000}{200} = \tfrac{1}{\pi_1} = ${KAC_THIN}\) minutes. In general the <strong>mean return time</strong> to a state \(j\) is \(1/\pi_j\): rare states come back rarely.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt nicht ein Lauf, sondern die Verteilung \(p_n\): Die Balken zeigen für die Starts dünn, normal und tief, wie wahrscheinlich das Buch nach \(n\) Minuten in welchem Zustand ist. Wie stark hängt \(p_{${STARTS_N}}\) noch vom Start ab?</p>`,
          T`<p>Now not one run but the distribution \(p_n\): for the starts thin, normal and deep, the bars show how likely the book is in each state after \(n\) minutes. How much does \(p_{${STARTS_N}}\) still depend on the start?</p>`),
        widget: startsWidget,
        options: [
          { value: 'little', label: L('Kaum noch – alle drei liegen nahe bei π', 'Hardly at all – all three are close to π') },
          { value: 'much', label: L('Stark – vom Start dünn ist „dünn“ viel wahrscheinlicher', 'A lot – from the start thin, “thin” is much more likely'), why: L('Schieb den Regler auf ' + STARTS_N + ': Die Balken unterscheiden sich kaum noch.', 'Move the slider to ' + STARTS_N + ': the bars hardly differ any more.') },
          { value: 'deep', label: L('Vom Start tief bleibt „tief“ dauerhaft am wahrscheinlichsten', 'From the start deep, “deep” stays the most likely for good'), why: L('Am Anfang ja, aber der Vorsprung schmilzt jede Minute. Schieb den Regler.', 'At first, yes, but the lead melts every minute. Move the slider.') }
        ],
        answer: 'little',
        explain: L(T`<p>Bei \(n = ${STARTS_N}\) unterscheiden sich die Starts nur noch um höchstens \(${tex(GAP12, 3)}\). Hier strebt nicht nur der Zeitanteil, sondern die Verteilung selbst gegen π: \(p_n = p_0 P^n \to \pi\) für jeden Start \(p_0\). Ob das immer so ist, zeigt das nächste Beispiel.</p>`,
          T`<p>At \(n = ${STARTS_N}\) the starts differ by at most \(${tex(GAP12, 3)}\). Here not only the share of time but the distribution itself tends to π: \(p_n = p_0 P^n \to \pi\) for every start \(p_0\). Whether that is always so, the next example shows.</p>`)
      },
      {
        type: 'predict',
        body: L('<p>Ein anderer Market Maker bekommt <strong>jede</strong> Minute genau einen Fill, Kauf oder Verkauf je zur Hälfte. Bei short oder long quotet er nur noch die Gegenseite.</p>' + T`<p>Er startet flach. Pendelt sich \(P(\text{flach in Minute } n)\) mit wachsendem \(n\) ein?</p>`,
          '<p>Another market maker gets exactly one fill <strong>every</strong> minute, a buy or a sell with equal chance. When short or long, the market maker only quotes the other side.</p>' + T`<p>The start is flat. Does \(P(\text{flat in minute } n)\) settle as \(n\) grows?</p>`),
        widget: (el) => el.appendChild(flipDiagramEl(0)),
        options: [
          { value: 'half', label: L('Ja, bei ' + num(0.5), 'Yes, at ' + num(0.5)), why: L('π_flach ist tatsächlich 0,5. Ob sich die Wahrscheinlichkeit dort einpendelt, zeigen die ersten Minuten.', 'π_flat really is 0.5. Whether the probability settles there, the first minutes will show.') },
          { value: 'jump', label: L('Nein, sie springt hin und her', 'No, it jumps back and forth'), why: L('Gutes Gespür – sieh es dir an.', 'Good instinct – take a look.') },
          { value: 'third', label: L('Ja, bei 1/3', 'Yes, at 1/3'), why: L('Flach ist hier doppelt so häufig wie short oder long.', 'Flat is twice as common as short or long here.') }
        ],
        explain: L('<p>Probier es aus.</p>', '<p>Try it out.</p>')
      },
      {
        type: 'sim',
        body: L(T`<p>Jeder Klick ist eine Minute. Blau: \(P(\text{flach in Minute } n)\), grün: der erwartete Anteil flacher Minuten bis \(n\). Schalte auch auf „manchmal keiner“: Dann bleibt das Inventar mit ${num(0.2)} einfach, wo es ist. Mach mindestens 8 Schritte.</p>`,
          T`<p>Each click is one minute. Blue: \(P(\text{flat in minute } n)\), green: the expected share of flat minutes up to \(n\). Also switch to “sometimes none”: then the inventory simply stays where it is with ${num(0.2)}. Take at least 8 steps.</p>`),
        widget: rhythmSim,
        explain: L('<p>Ohne Pausen springt die Wahrscheinlichkeit für flach für immer zwischen 1 und 0; der Zeitanteil nähert sich trotzdem 0,5. Mit Pausen pendelt sich auch die Wahrscheinlichkeit bei 0,5 ein.</p>',
          '<p>Without pauses the probability of flat jumps between 1 and 0 for ever; the share of time still approaches 0.5. With pauses the probability settles at 0.5 too.</p>')
      },
      {
        type: 'choice',
        given: FLIP_GIVEN,
        body: L('<p>Was passiert, wenn es jede Minute einen Fill gibt?</p>', '<p>What happens if there is a fill every minute?</p>'),
        options: [
          { value: 'alt', label: L(T`\(P(\text{flach})\) ist abwechselnd 1 und 0 und pendelt sich nie ein – der Zeitanteil flach nähert sich aber \(${tex(0.5)}\)`, T`\(P(\text{flat})\) alternates between 1 and 0 and never settles – but the share of flat time approaches \(${tex(0.5)}\)`) },
          { value: 'conv', label: L(T`\(P(\text{flach})\) pendelt sich bei \(${tex(0.5)}\) ein`, T`\(P(\text{flat})\) settles at \(${tex(0.5)}\)`), why: L('Starte flach: In Minute 1 ist das Inventar sicher short oder long, in Minute 2 sicher wieder flach – immer abwechselnd.', 'Start flat: in minute 1 the inventory is surely short or long, in minute 2 surely flat again – always alternating.') },
          { value: 'none', label: L('Weder die Wahrscheinlichkeit noch der Zeitanteil pendeln sich ein', 'Neither the probability nor the share of time settles'), why: L('Der Zeitanteil schon: Jede zweite Minute ist flach, also auf Dauer die Hälfte.', 'The share of time does: every other minute is flat, so half of them in the long run.') }
        ],
        answer: 'alt',
        scaffold: {
          body: L('<p>Start flach. Wo ist das Inventar in Minute 1 – und in Minute 2?</p>', '<p>Start flat. Where is the inventory in minute 1 – and in minute 2?</p>'),
          options: [
            { value: 'ok', label: L('Minute 1: short oder long; Minute 2: flach', 'Minute 1: short or long; minute 2: flat') },
            { value: 'stay', label: L('Minute 1: flach; Minute 2: short oder long', 'Minute 1: flat; minute 2: short or long'), why: L('Jede Minute gibt es einen Fill – flach bleiben geht nicht.', 'There is a fill every minute – staying flat is impossible.') }
          ],
          answer: 'ok',
          explain: L('Flach also genau in den geraden Minuten: 1, 0, 1, 0, …', 'So flat exactly in the even minutes: 1, 0, 1, 0, …')
        },
        explain: L(T`<p>Die Kette ist <strong>periodisch</strong> mit Periode 2: Nach flach kommt sie nur in geraden Minuten zurück. \(\pi = ${vecTex(FLIP_PI)}\) existiert und ist der Zeitanteil – aber \(p_n\) konvergiert nicht.</p>`,
          T`<p>The chain is <strong>periodic</strong> with period 2: it only returns to flat in even minutes. \(\pi = ${vecTex(FLIP_PI)}\) exists and is the share of time – but \(p_n\) does not converge.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Ein Market Maker ist short, flach oder long; er bekommt jede Minute genau einen Fill, Kauf oder Verkauf je zur Hälfte; bei short oder long quotet er nur noch die Gegenseite; er startet flach. Dann ist \(P(\text{flach in Minute } n)\) abwechselnd 1 und 0.`,
          T`A market maker is short, flat or long and gets exactly one fill every minute, a buy or a sell with equal chance; when short or long, the market maker only quotes the other side; the start is flat. Then \(P(\text{flat in minute } n)\) alternates between 1 and 0.`),
        body: L(T`<p>Welche kleine Änderung lässt \(P(\text{flach in Minute } n)\) konvergieren?</p>`, T`<p>Which small change makes \(P(\text{flat in minute } n)\) converge?</p>`),
        options: [
          { value: 'loop', label: L('Ab und zu eine Minute ohne Fill erlauben – eine Schleife', 'Allow a minute without a fill now and then – a loop') },
          { value: 'start', label: L('Long statt flach starten', 'Start long instead of flat'), why: L('Dann ist die Wahrscheinlichkeit für flach abwechselnd 0 und 1 – nur um eine Minute versetzt.', 'Then the probability of flat alternates between 0 and 1 – just shifted by a minute.') },
          { value: 'longer', label: L('Einfach länger warten', 'Simply wait longer'), why: L('Der Takt bleibt bei jedem n: gerade Minuten flach, ungerade nicht.', 'The rhythm stays for every n: even minutes flat, odd ones not.') }
        ],
        answer: 'loop',
        explain: L(T`<p>Eine Schleife bricht den Takt; die Kette heißt dann <strong>aperiodisch</strong>. Für eine endliche, irreduzible, aperiodische Kette gilt \(p_n \to \pi\) von jedem Start aus. Irreduzibel allein garantiert nur, dass die <em>Zeitanteile</em> gegen π gehen.</p>`,
          T`<p>A loop breaks the rhythm; the chain is then called <strong>aperiodic</strong>. For a finite, irreducible, aperiodic chain, \(p_n \to \pi\) from every start. Irreducible alone only guarantees that the <em>shares of time</em> tend to π.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Bei welcher Kette strebt \(p_n\) von <strong>jedem</strong> Start aus gegen dieselbe Verteilung?</p>`, T`<p>For which chain does \(p_n\) tend to the same distribution from <strong>every</strong> start?</p>`),
        options: [
          { value: 'a', label: T`\(A = ${matTex(CONV_A)}\)`, why: L(T`A ist periodisch: Die Kette wechselt jeden Schritt den Zustand, \(p_n\) springt hin und her.`, T`A is periodic: the chain changes state every step, and \(p_n\) jumps back and forth.`) },
          { value: 'b', label: T`\(B = ${matTex(CONV_B)}\)`, why: L(T`B hat zwei absorbierende Zustände: Wohin \(p_n\) strebt, hängt vom Start ab.`, T`B has two absorbing states: where \(p_n\) heads depends on the start.`) },
          { value: 'c', label: T`\(C = ${matTex(CONV_C)}\)` }
        ],
        answer: 'c',
        explain: L(T`<p>C ist irreduzibel und hat Schleifen, ist also aperiodisch: \(p_n \to \pi = \left(\tfrac27${SEP}\tfrac57\right)\) von jedem Start aus.</p>`,
          T`<p>C is irreducible and has loops, so it is aperiodic: \(p_n \to \pi = \left(\tfrac27${SEP}\tfrac57\right)\) from every start.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Spread ist pro Sekunde eng oder weit:</p>\[P = ${matTex(SP4)}\]<p>Wie viele Sekunden vergehen im Mittel von einer weiten Sekunde bis zur nächsten?</p>`,
          T`<p>The spread is narrow or wide each second:</p>\[P = ${matTex(SP4)}\]<p>On average, how many seconds pass from one wide second to the next?</p>`),
        answer: SP4_RET,
        tol: INT,
        percentHint: false,
        unit: L('Sekunden', 'seconds'),
        mistakes: [
          { value: SP4_PI[1], message: L(T`Das ist \(\pi_{\text{weit}}\), keine Zeit.`, T`That is \(\pi_{\text{wide}}\), not a time.`) },
          { value: 1 / SP4_PI[0], message: L('Das ist die mittlere Rückkehrzeit für eng.', 'That is the mean return time for narrow.') },
          { value: 1 / SP4[1][0], message: L('So lange dauert eine weite Phase im Mittel. Danach muss der Spread aber erst wieder weit werden.', 'That is how long a wide phase lasts on average. After it, the spread first has to turn wide again.') }
        ],
        explain: L(T`<p>\(\pi_{\text{weit}} = \tfrac{${tex(0.1)}}{${tex(0.1)} + ${tex(0.3)}} = ${tex(SP4_PI[1])}\), also \(1/\pi_{\text{weit}} = ${SP4_RET}\) Sekunden.</p>`,
          T`<p>\(\pi_{\text{wide}} = \tfrac{${tex(0.1)}}{${tex(0.1)} + ${tex(0.3)}} = ${tex(SP4_PI[1])}\), so \(1/\pi_{\text{wide}} = ${SP4_RET}\) seconds.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: stationary does not mean "at a fixed time" ----------

  const hecticAt = (p0, n) => iterate(p0, REGIME, n)[1];
  const H_NOW = [0, 1];
  const H1 = hecticAt(H_NOW, 1);
  const H2 = hecticAt(H_NOW, 2);
  const H3 = hecticAt(H_NOW, 3);
  const H5 = hecticAt(H_NOW, 5);
  const R_LAMBDA = clean(REGIME[0][0] + REGIME[1][1] - 1);
  const THRESH = 0.4;
  let BELOW = 0;
  while (hecticAt(H_NOW, BELOW) >= THRESH) BELOW += 1;
  const H_BELOW_PREV = hecticAt(H_NOW, BELOW - 1);
  const R_NEXT_PI = hecticAt(REGIME_PI, 1);
  const NEXT3 = clean(H1 + H2 + H3);
  const SP5 = [[0.8, 0.2], [0.4, 0.6]];
  const SP5_W2 = iterate([0, 1], SP5, 2)[1];
  const SP5_PI = stationary(SP5);
  const SWITCHES_PI = Math.round(1000 * (REGIME_PI[0] * REGIME[0][1] + REGIME_PI[1] * REGIME[1][0]));

  // Slider n: P(hectic in minute n) from the starts hectic and calm, with π and the 0.4 line.
  function horizonWidget(el) {
    const N = 40;
    const fromH = [];
    const fromC = [];
    for (let n = 0; n <= N; n += 1) {
      fromH.push([n, hecticAt([0, 1], n)]);
      fromC.push([n, hecticAt([1, 0], n)]);
    }
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Minute n', 'Minute n'), min: 0, max: N, step: 1, value: 5, format: (v) => String(v), onInput: draw });
    el.append(s.el, box, SL.ui.legend([
      { cls: 'c-theory', label: L('Start hektisch', 'start hectic') },
      { cls: 'c-emp', label: L('Start ruhig', 'start calm') },
      { cls: 'c-muted', label: L('gestrichelt: π_hektisch = 1/3', 'dashed: π_hectic = 1/3') },
      { cls: 'c-alt', label: L('gestrichelt: ', 'dashed: ') + num(THRESH) }
    ]), out);
    function draw(v) {
      const n = Math.round(v);
      clear(box);
      const c = SL.Chart(box, { x: [0, N], y: [0, 1], height: 200, integerX: true, xLabel: L('Minute n', 'minute n'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (y) => num(y, 2) });
      c.hline(REGIME_PI[1], { cls: 'c-muted' }).hline(THRESH, { cls: 'c-alt' });
      c.line(fromH, { cls: 'c-theory' }).line(fromC, { cls: 'c-emp' });
      c.vline(n, { cls: 'c-muted' });
      c.dots([fromH[n]], { cls: 'c-theory', r: 4.5 }).dots([fromC[n]], { cls: 'c-emp', r: 4.5 });
      out.textContent = L('Minute ' + n + ': vom Start hektisch ' + num(fromH[n][1], 3) + '; vom Start ruhig ' + num(fromC[n][1], 3) + '; π: ' + num(REGIME_PI[1], 3),
        'Minute ' + n + ': from the start hectic ' + num(fromH[n][1], 3) + '; from the start calm ' + num(fromC[n][1], 3) + '; π: ' + num(REGIME_PI[1], 3));
    }
    draw(5);
  }

  // 1000 markets follow the regime chain; the share of hectic markets over time for a chosen start.
  function marketsSim(el, api) {
    const N = 1000;
    const GOAL = 30;
    const MAXT = 120;
    let mode = 'hectic';
    let states;
    let t;
    let shares;
    let switched = null;
    let total = 0;
    const chartEl = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({
      label: L('Start der 1000 Märkte', 'Start of the 1000 markets'),
      options: [
        { value: 'hectic', label: L('alle hektisch', 'all hectic') },
        { value: 'calm', label: L('alle ruhig', 'all calm') },
        { value: 'pi', label: L('zufällig nach π', 'random by π') }
      ],
      value: mode,
      onChange: (v) => {
        mode = v;
        reset();
      }
    });
    el.append(seg.el,
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('10 Minuten', '10 minutes'), () => advance(10), 'btn-primary'),
        SL.ui.button(L('1 Minute', '1 minute'), () => advance(1))),
      chartEl,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Anteil hektisch (Simulation)', 'share hectic (simulation)') },
        { cls: 'c-theory', label: L(T`Rechnung p₀Pⁿ`, T`calculation p₀Pⁿ`) },
        { cls: 'c-muted', label: L('gestrichelt: π_hektisch', 'dashed: π_hectic') }
      ]),
      out, goal);

    const start = () => (mode === 'hectic' ? [0, 1] : mode === 'calm' ? [1, 0] : REGIME_PI);
    const share = () => states.reduce((a, b) => a + b, 0) / N;

    function reset() {
      states = [];
      for (let i = 0; i < N; i += 1) states.push(mode === 'hectic' ? 1 : mode === 'calm' ? 0 : (api.rng.uniform() < REGIME_PI[1] ? 1 : 0));
      t = 0;
      switched = null;
      shares = [[0, share()]];
      draw();
    }

    function advance(m) {
      for (let k = 0; k < m && t < MAXT; k += 1) {
        let sw = 0;
        states = states.map((s) => {
          const next = api.rng.uniform() < REGIME[s][1] ? 1 : 0;
          if (next !== s) sw += 1;
          return next;
        });
        t += 1;
        switched = sw;
        shares.push([t, share()]);
      }
      total += m;
      draw();
      if (total >= GOAL) api.done();
    }

    function draw() {
      const X = Math.max(60, t);
      const theory = [];
      for (let n = 0; n <= X; n += 1) theory.push([n, iterate(start(), REGIME, n)[1]]);
      clear(chartEl);
      SL.Chart(chartEl, { x: [0, X], y: [0, 1], height: 190, xLabel: L('Minute', 'minute'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (y) => num(y, 2) })
        .hline(REGIME_PI[1], { cls: 'c-muted' })
        .line(theory, { cls: 'c-theory' })
        .line(shares, { cls: 'c-emp' });
      const k = states.reduce((a, b) => a + b, 0);
      out.textContent = L('Minute ' + t + '; hektisch: ' + k + ' von ' + N, 'Minute ' + t + '; hectic: ' + k + ' of ' + N) +
        (switched === null ? '' : L('; Wechsel in der letzten Minute: ' + switched, '; switches in the last minute: ' + switched));
      goal.textContent = total >= GOAL
        ? L('Gut. Probier auch die anderen Starts.', 'Good. Try the other starts too.')
        : L('Lass mindestens ' + GOAL + ' Minuten laufen.', 'Run at least ' + GOAL + ' minutes.');
    }
    reset();
  }

  const SP5_TABLE = matTable(SP5, [NARROW, WIDE]);

  SL.registerCardLesson({
    id: 'sp5-zeitpunkt',
    area: AREA,
    level: 5,
    order: 5,
    title: L('Stationär heißt nicht „zu einem festen Zeitpunkt“', 'Stationary does not mean “at a fixed time”'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Markt ist jede Minute ruhig oder hektisch. Auf lange Sicht ist ein Drittel der Minuten hektisch: \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\).</p><p>Gerade ist der Markt hektisch. Wie wahrscheinlich ist er in 5 Minuten hektisch?</p>`,
          T`<p>A market is calm or hectic every minute. In the long run a third of the minutes are hectic: \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\).</p><p>Right now the market is hectic. How likely is it to be hectic in 5 minutes?</p>`),
        widget: regimeDiagram,
        options: [
          { value: 'pi', label: L('Etwa 1/3 – so sagt es π', 'About 1/3 – that is what π says'), why: L('π beschreibt die lange Sicht. Ob 5 Minuten dafür reichen, rechnen wir nach.', 'π describes the long run. Whether 5 minutes are enough for that, we will work out.') },
          { value: 'more', label: L('Deutlich mehr als 1/3', 'Clearly more than 1/3'), why: L('Gutes Gespür: Hektische Phasen halten an.', 'Good instinct: hectic phases persist.') },
          { value: 'less', label: L('Weniger als 1/3', 'Less than 1/3'), why: L('Hektisch bleibt er mit 0,9 pro Minute – das spricht eher für mehr.', 'It stays hectic with 0.9 per minute – that points to more, if anything.') }
        ],
        explain: L('<p>Rechnen wir Schritt für Schritt.</p>', '<p>Let’s work it out step by step.</p>')
      },
      {
        type: 'number',
        body: L('<p>Der Markt ist jetzt hektisch. Wie wahrscheinlich ist er in der nächsten Minute hektisch?</p>', '<p>The market is hectic now. How likely is it to be hectic in the next minute?</p>'),
        widget: tableWidget(REGIME, REGIME_LABELS),
        answer: H1,
        mistakes: [
          { value: REGIME_PI[1], message: L('Das ist π_hektisch. Du weißt aber, dass der Markt jetzt hektisch ist – die Antwort steht in der Zeile von P.', 'That is π_hectic. But you know the market is hectic now – the answer is in the row of P.') },
          { value: REGIME[1][0], message: L('Das ist die Chance, ruhig zu werden.', 'That is the chance of turning calm.') }
        ],
        explain: L(T`<p>Die Zeile „hektisch“ von \(P\): \(${tex(H1)}\) – fast dreimal so viel wie \(\pi_{\text{hektisch}} = \tfrac13\).</p>`,
          T`<p>The row “hectic” of \(P\): \(${tex(H1)}\) – almost three times \(\pi_{\text{hectic}} = \tfrac13\).</p>`)
      },
      {
        type: 'number',
        given: L('Der Markt ist jetzt hektisch; in der nächsten Minute ist er mit ' + num(H1) + ' hektisch.', 'The market is hectic now; in the next minute it is hectic with ' + num(H1) + '.'),
        body: L('<p>Und in <strong>2</strong> Minuten?</p>', '<p>And in <strong>2</strong> minutes?</p>'),
        widget: tableWidget(REGIME, REGIME_LABELS),
        answer: H2,
        mistakes: [
          { value: clean(REGIME[1][1] * REGIME[1][1]), message: L('Das ist nur der Weg über hektisch. Auch hektisch → ruhig → hektisch zählt.', 'That is only the path via hectic. Hectic → calm → hectic counts too.') },
          { value: REGIME_PI[1], message: L('Das ist π. Nach zwei Minuten wirkt der Start noch stark nach.', 'That is π. After two minutes the start still matters a lot.') },
          { value: H1, message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') }
        ],
        scaffold: {
          body: L('<p>Über welche Zwischenzustände führt der Weg hektisch → ? → hektisch?</p>', '<p>Via which intermediate states does the path hectic → ? → hectic go?</p>'),
          options: [
            { value: 'both', label: L('über hektisch und über ruhig', 'via hectic and via calm') },
            { value: 'h', label: L('nur über hektisch', 'only via hectic'), why: L(T`Auch hektisch → ruhig → hektisch ist möglich: \(${tex(REGIME[1][0])} \cdot ${tex(REGIME[0][1])}\).`, T`Hectic → calm → hectic is possible too: \(${tex(REGIME[1][0])} \cdot ${tex(REGIME[0][1])}\).`) }
          ],
          answer: 'both',
          explain: L('Zwei Wege, jeweils multiplizieren und dann addieren.', 'Two paths: multiply along each, then add.')
        },
        explain: L(T`<p>\(${tex(0.9)} \cdot ${tex(0.9)} + ${tex(0.1)} \cdot ${tex(0.05)} = ${tex(0.81)} + ${tex(0.005)} = ${tex(H2)} = (P^2)_{22}\).</p>`,
          T`<p>\(${tex(0.9)} \cdot ${tex(0.9)} + ${tex(0.1)} \cdot ${tex(0.05)} = ${tex(0.81)} + ${tex(0.005)} = ${tex(H2)} = (P^2)_{22}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Kurven zeigen \(P(\text{hektisch in Minute } n)\) für die Starts hektisch und ruhig. Ab welcher Minute \(n\) liegt die Wahrscheinlichkeit vom Start hektisch zum ersten Mal unter \(${tex(THRESH)}\)?</p>`,
          T`<p>The curves show \(P(\text{hectic in minute } n)\) for the starts hectic and calm. From which minute \(n\) on is the probability from the start hectic below \(${tex(THRESH)}\) for the first time?</p>`),
        widget: horizonWidget,
        answer: BELOW,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Nach 5 Minuten sind es noch ' + num(H5, 2) + '.', 'After 5 minutes it is still ' + num(H5, 2) + '.') },
          { value: BELOW - 1, message: L('Bei n = ' + (BELOW - 1) + ' sind es noch ' + num(H_BELOW_PREV, 3) + ' – knapp darüber.', 'At n = ' + (BELOW - 1) + ' it is still ' + num(H_BELOW_PREV, 3) + ' – just above.') }
        ],
        scaffold: {
          body: L(T`<p>Der Überschuss über \(\tfrac13\) schrumpft jede Minute um denselben Faktor: \(${tex(2 / 3, 3)} \to ${tex(H1 - 1 / 3, 3)} \to ${tex(H2 - 1 / 3, 3)} \to \dots\) Welcher Faktor ist das?</p>`,
            T`<p>The excess over \(\tfrac13\) shrinks by the same factor every minute: \(${tex(2 / 3, 3)} \to ${tex(H1 - 1 / 3, 3)} \to ${tex(H2 - 1 / 3, 3)} \to \dots\) Which factor is it?</p>`),
          options: [
            { value: 'l', label: num(R_LAMBDA) },
            { value: 'p', label: num(REGIME[1][1]), why: L('0,9 ist die Chance, hektisch zu bleiben. Teile zwei aufeinanderfolgende Überschüsse: 0,567 : 0,667.', '0.9 is the chance of staying hectic. Divide two consecutive excesses: 0.567 ÷ 0.667.') },
            { value: 'q', label: num(REGIME[0][1]), why: L('0,05 ist die Chance von ruhig nach hektisch, kein Faktor.', '0.05 is the chance of going from calm to hectic, not a factor.') }
          ],
          answer: 'l',
          explain: L('0,95 + 0,9 − 1 = 0,85: Wie in Werkzeuge 8 bestimmt dieser Faktor das Tempo. Lies jetzt am Regler ab.', '0.95 + 0.9 − 1 = 0.85: as in Toolkit 8, this factor sets the pace. Now read it off with the slider.')
        },
        explain: L(T`<p>\(P(\text{hektisch in Minute } n) = \tfrac13 + \tfrac23 \cdot ${tex(R_LAMBDA)}^n\). Unter \(${tex(THRESH)}\) liegt das erst ab \(n = ${BELOW}\): Eine Viertelstunde lang sagt der aktuelle Zustand mehr als π. Wie lange eine Kette braucht, um ihren Start zu vergessen, heißt <strong>Mischzeit</strong>.</p>`,
          T`<p>\(P(\text{hectic in minute } n) = \tfrac13 + \tfrac23 \cdot ${tex(R_LAMBDA)}^n\). It is below \(${tex(THRESH)}\) only from \(n = ${BELOW}\) on: for a quarter of an hour the current state says more than π. How long a chain needs to forget its start is called its <strong>mixing time</strong>.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt weißt du nichts über den aktuellen Zustand und nimmst die langfristigen Anteile: \(p_0 = \pi = \left(\tfrac23${SEP}\tfrac13\right)\). Wie wahrscheinlich ist der Markt in der nächsten Minute hektisch?</p>`,
          T`<p>Now you know nothing about the current state and take the long-run shares: \(p_0 = \pi = \left(\tfrac23${SEP}\tfrac13\right)\). How likely is the market to be hectic in the next minute?</p>`),
        widget: tableWidget(REGIME, REGIME_LABELS),
        answer: R_NEXT_PI,
        answerText: L('1/3 ≈ 0,333', '1/3 ≈ 0.333'),
        mistakes: [
          { value: H1, message: L('0,9 gilt nur, wenn der Markt sicher hektisch ist.', '0.9 only holds if the market is certainly hectic.') },
          { value: clean((2 / 3) * REGIME[0][1]), message: L('Das ist nur der Weg ruhig → hektisch. Dazu kommen die hektischen Märkte, die hektisch bleiben.', 'That is only the path calm → hectic. The hectic markets that stay hectic come on top.') },
          { value: clean((1 / 3) * REGIME[1][1]), message: L('Das ist nur der Weg hektisch → hektisch. Dazu kommen die ruhigen Märkte, die hektisch werden.', 'That is only the path hectic → hectic. The calm markets that turn hectic come on top.') }
        ],
        explain: L(T`<p>\(\tfrac23 \cdot ${tex(0.05)} + \tfrac13 \cdot ${tex(0.9)} = \tfrac{1}{30} + \tfrac{9}{30} = \tfrac13\). Startet die Kette in π, ist sie zu <strong>jedem</strong> Zeitpunkt π-verteilt. Genau das heißt „stationär“.</p>`,
          T`<p>\(\tfrac23 \cdot ${tex(0.05)} + \tfrac13 \cdot ${tex(0.9)} = \tfrac{1}{30} + \tfrac{9}{30} = \tfrac13\). If the chain starts in π, it is π-distributed at <strong>every</strong> time. That is exactly what “stationary” means.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>1000 Märkte folgen dieser Kette. Wähle, wie sie starten, und lass die Zeit laufen. Blau ist der simulierte Anteil hektischer Märkte, orange die Rechnung. Lass mindestens 30 Minuten laufen und probier auch „zufällig nach π“.</p>',
          '<p>1000 markets follow this chain. Choose how they start and let time run. Blue is the simulated share of hectic markets, orange the calculation. Run at least 30 minutes and also try “random by π”.</p>'),
        widget: marketsSim,
        explain: L('<p>Alle hektisch: Der Anteil sinkt und liegt nach rund einer halben Stunde bei etwa 1/3. Start nach π: Der Anteil liegt von Anfang an bei 1/3 – obwohl jede Minute Dutzende Märkte wechseln.</p>',
          '<p>All hectic: the share falls and is close to 1/3 after about half an hour. Start by π: the share sits at 1/3 from the beginning – even though dozens of markets switch every minute.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`1000 Märkte starten unabhängig nach \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\), in der Reihenfolge ruhig, hektisch. Die Darstellung zeigt den Anteil hektischer Märkte und die Zustandswechsel einzelner Märkte im Zeitverlauf.`,
          T`1000 markets start independently according to \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\), in the order calm, hectic. The display shows the share of hectic markets and the state changes of individual markets over time.`),
        body: L('<p>Was zeigt der Start „zufällig nach π“?</p>', '<p>What does the start “random by π” show?</p>'),
        options: [
          { value: 'flat', label: L('Der Anteil bleibt von Anfang an bei etwa 1/3, obwohl einzelne Märkte ständig wechseln', 'The share stays at about 1/3 from the start, although single markets keep switching') },
          { value: 'still', label: L('Die Märkte hören auf zu wechseln', 'The markets stop switching'), why: L('Die Anzeige zählt jede Minute rund ' + SWITCHES_PI + ' Wechsel. Nur der Anteil bleibt ungefähr gleich.', 'The read-out counts about ' + SWITCHES_PI + ' switches every minute. Only the share stays about the same.') },
          { value: 'rise', label: L('Der Anteil steigt erst und fällt dann auf 1/3', 'The share first rises and then falls to 1/3'), why: L('Das passiert bei keinem Start: Von „alle hektisch“ fällt er, von „alle ruhig“ steigt er – jeweils ohne Umweg.', 'That happens for no start: from “all hectic” it falls, from “all calm” it rises – each without a detour.') }
        ],
        answer: 'flat',
        explain: L('<p>Stationär heißt: Die <strong>Verteilung</strong> steht still, nicht die Kette. Und sie steht nur still, wenn die Kette in π startet. Wer den aktuellen Zustand kennt, startet nicht in π.</p>',
          '<p>Stationary means: the <strong>distribution</strong> stands still, not the chain. And it only stands still if the chain starts in π. If you know the current state, you do not start in π.</p>')
      },
      {
        type: 'choice',
        given: L(T`Der Markt ist jede Minute ruhig oder hektisch: ruhig bleibt mit ${num(REGIME[0][0])} ruhig, hektisch mit ${num(REGIME[1][1])} hektisch; auf lange Sicht ist ein Drittel der Minuten hektisch, \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\).`,
          T`The market is calm or hectic every minute: calm stays calm with ${num(REGIME[0][0])}, hectic stays hectic with ${num(REGIME[1][1])}; in the long run a third of the minutes are hectic, \(\pi = \left(\tfrac23${SEP}\tfrac13\right)\).`),
        body: L('<p>Ein Market Maker passt seinen Spread daran an, wie wahrscheinlich die nächste Minute hektisch ist. Gerade ist der Markt hektisch. Mit welcher Zahl sollte er rechnen?</p>',
          '<p>A market maker sets the spread according to how likely the next minute is hectic. Right now the market is hectic. Which number should the market maker use?</p>'),
        options: [
          { value: 'row', label: L(num(H1) + ' – aus der Zeile von P', num(H1) + ' – from the row of P') },
          { value: 'pi', label: L('1/3 – den langfristigen Anteil', '1/3 – the long-run share'), why: L('1/3 ignoriert, was er jetzt weiß. Direkt nach einem Umschwung unterschätzt er das Risiko fast um das Dreifache.', '1/3 ignores what is known now. Right after a switch it underestimates the risk almost threefold.') },
          { value: 'half', label: L(num(0.5) + ' – genau weiß man es ja nicht', num(0.5) + ' – nobody knows for sure anyway'), why: L('Er weiß eine Menge: Hektische Phasen halten an, mit 0,9 pro Minute.', 'A lot is known: hectic phases persist, with 0.9 per minute.') }
        ],
        answer: 'row',
        explain: L(T`<p>Für die nächsten Minuten zählt \(p_0 P^n\) mit dem bekannten Start. π ist die richtige Zahl für lange Zeiträume – etwa für die Frage, wie viele hektische Minuten ein Monat hat.</p>`,
          T`<p>For the next minutes what counts is \(p_0 P^n\) with the known start. π is the right number for long periods – for example for the question how many hectic minutes a month has.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welche Aussage über die stationäre Verteilung π stimmt?</p>', '<p>Which statement about the stationary distribution π is true?</p>'),
        options: [
          { value: 'fixed', label: L(T`π ist die Verteilung der Kette zu jedem festen Zeitpunkt \(n\)`, T`π is the distribution of the chain at every fixed time \(n\)`), why: L(T`Nur, wenn sie in π startet. Mit bekanntem Start ist \(p_n = p_0 P^n\) – bei \(n = 5\) etwa ${num(H5, 2)} statt 1/3.`, T`Only if it starts in π. With a known start \(p_n = p_0 P^n\) – at \(n = 5\) about ${num(H5, 2)} instead of 1/3.`) },
          { value: 'long', label: L(T`π beschreibt die lange Sicht: den Zeitanteil und, ohne Periodizität, den Grenzwert von \(p_n\). Zu einem festen \(n\) hängt \(p_n\) vom Start ab.`, T`π describes the long run: the share of time and, without periodicity, the limit of \(p_n\). At a fixed \(n\), \(p_n\) depends on the start.`) },
          { value: 'stop', label: L('π heißt: Die Kette bewegt sich nicht mehr', 'π means: the chain no longer moves'), why: L('Die Kette springt weiter – nur die Verteilung ändert sich nicht mehr, wenn sie in π startet.', 'The chain keeps jumping – only the distribution stops changing, if it starts in π.') }
        ],
        answer: 'long',
        explain: L(T`<p>Das ist der Kern dieser Woche: Die stationäre Verteilung ist <em>nicht</em> die Verteilung der Kette zu einem festen Zeitpunkt. Garantiert ist sie das nur bei einem Start in π. Sonst rechnest du \(p_n = p_0 P^n\) aus: Meist nähert sich \(p_n\) erst mit der Zeit an π an, bei periodischen Ketten nicht einmal das.</p>`,
          T`<p>This is the core of this week: the stationary distribution is <em>not</em> the distribution of the chain at a fixed time. It is only guaranteed to be that for a start in π. Otherwise you compute \(p_n = p_0 P^n\): usually \(p_n\) only approaches π over time, and for periodic chains not even that.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Spread ist pro Sekunde eng oder weit:</p>' + SP5_TABLE + T`<p>Gerade ist er weit. Wie wahrscheinlich ist er in 2 Sekunden weit? (Zum Vergleich: \(\pi_{\text{weit}} = \tfrac13\).)</p>`,
          '<p>A spread is narrow or wide each second:</p>' + SP5_TABLE + T`<p>Right now it is wide. How likely is it to be wide in 2 seconds? (For comparison: \(\pi_{\text{wide}} = \tfrac13\).)</p>`),
        answer: SP5_W2,
        mistakes: [
          { value: SP5_PI[1], message: L('Das ist π. Nach zwei Sekunden wirkt der Start noch nach.', 'That is π. After two seconds the start still matters.') },
          { value: clean(SP5[1][1] * SP5[1][1]), message: L('Das ist nur der Weg weit → weit → weit. Auch weit → eng → weit zählt.', 'That is only the path wide → wide → wide. Wide → narrow → wide counts too.') },
          { value: SP5[1][1], message: L('Das ist der Wert nach einer Sekunde.', 'That is the value after one second.') }
        ],
        explain: L(T`<p>\(${tex(0.6)} \cdot ${tex(0.6)} + ${tex(0.4)} \cdot ${tex(0.2)} = ${tex(0.36)} + ${tex(0.08)} = ${tex(SP5_W2)}\) – deutlich mehr als \(\tfrac13\).</p>`,
          T`<p>\(${tex(0.6)} \cdot ${tex(0.6)} + ${tex(0.4)} \cdot ${tex(0.2)} = ${tex(0.36)} + ${tex(0.08)} = ${tex(SP5_W2)}\) – clearly more than \(\tfrac13\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zurück zum Markt, der jetzt hektisch ist. Wie viele der nächsten 3 Minuten sind im Mittel hektisch? Du kennst \(${tex(H1)}\) und \(${tex(H2)}\) für Minute 1 und 2.</p>`,
          T`<p>Back to the market, which is hectic now. On average, how many of the next 3 minutes are hectic? You know \(${tex(H1)}\) and \(${tex(H2)}\) for minutes 1 and 2.</p>`),
        widget: tableWidget(REGIME, REGIME_LABELS),
        answer: NEXT3,
        tol: { rel: 0.005 },
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: 1, message: L('3 · 1/3 nutzt π – aber der Markt ist jetzt hektisch.', '3 · 1/3 uses π – but the market is hectic now.') },
          { value: clean(3 * H1), message: L('3 · 0,9 nimmt an, dass jede Minute mit 0,9 hektisch ist. Ab Minute 2 sinkt die Chance.', '3 · 0.9 assumes every minute is hectic with 0.9. From minute 2 on the chance falls.') },
          { value: clean(H1 + H1 * H1 + H1 * H1 * H1), message: L('Das zählt nur die Wege, die ständig hektisch bleiben. Auch über ruhig kann der Markt wieder hektisch werden.', 'That only counts the paths that stay hectic throughout. The market can also turn hectic again via calm.') }
        ],
        explain: L(T`<p>Minute 3: \(${tex(H2)} \cdot ${tex(0.9)} + ${tex(clean(1 - H2))} \cdot ${tex(0.05)} = ${tex(H3, 5)}\). Linearität des Erwartungswerts: \(${tex(H1)} + ${tex(H2)} + ${tex(H3, 5)} \approx ${tex(NEXT3, 3)}\) hektische Minuten – mehr als doppelt so viele, wie π vorhersagt (\(3 \cdot \tfrac13 = 1\)).</p>`,
          T`<p>Minute 3: \(${tex(H2)} \cdot ${tex(0.9)} + ${tex(clean(1 - H2))} \cdot ${tex(0.05)} = ${tex(H3, 5)}\). Linearity of expectation: \(${tex(H1)} + ${tex(H2)} + ${tex(H3, 5)} \approx ${tex(NEXT3, 3)}\) hectic minutes – more than twice what π predicts (\(3 \cdot \tfrac13 = 1\)).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // n positive multiples of 1/unit that add up to 1: a random probability vector without zeros.
  function randomProb(rng, n, unitCount) {
    if (n === 1) return [1];
    const cuts = new Set();
    while (cuts.size < n - 1) cuts.add(rng.int(1, unitCount - 1));
    const edges = [0].concat(Array.from(cuts).sort((a, b) => a - b), [unitCount]);
    return edges.slice(1).map((e, i) => clean((e - edges[i]) / unitCount));
  }
  const tenth = (rng, lo, hi) => rng.int(lo, hi) / 10;
  const stateWord = (k) => L('Zustand ', 'state ') + k;
  // Two-state contexts: description, state names and the time unit.
  const CONTEXTS2 = [
    { text: L('Ein Markt ist in jeder Minute ruhig oder hektisch.', 'Each minute a market is calm or hectic.'), s: [CALM, HECTIC], unit: L('Minuten', 'minutes') },
    { text: L('Der Spread einer Aktie ist in jeder Sekunde eng oder weit.', 'Each second the spread of a share is narrow or wide.'), s: [NARROW, WIDE], unit: L('Sekunden', 'seconds') },
    { text: L('Deine Limit-Order steht in jeder Sekunde vorn oder dahinter.', 'Each second your limit order is at the front or behind.'), s: [L('vorn', 'at the front'), L('dahinter', 'behind')], unit: L('Sekunden', 'seconds') }
  ];
  const chainIntro = (ctx, P) => L(T`<p>${ctx.text} Übergangsmatrix (Reihenfolge: ${ctx.s[0]}, ${ctx.s[1]}):</p>\[P = ${matTex(P)}\]`,
    T`<p>${ctx.text} Transition matrix (order: ${ctx.s[0]}, ${ctx.s[1]}):</p>\[P = ${matTex(P)}\]`);
  // Pairs (a, b) = (P(1 -> 2), P(2 -> 1)) whose stationary vector has short decimals.
  // Not a symmetric pair such as [0.2, 0.2]: equally sticky states give ½ at a glance.
  const NICE2 = [[0.1, 0.3], [0.3, 0.1], [0.1, 0.4], [0.4, 0.1], [0.2, 0.3], [0.3, 0.2], [0.3, 0.5], [0.5, 0.3], [0.2, 0.6], [0.6, 0.2]];
  const chain2 = (a, b) => [[clean(1 - a), a], [b, clean(1 - b)]];

  // Difficulty 1: which state is absorbing?
  function absorbingTask(rng) {
    const k = rng.int(0, 2);
    const M = [0, 1, 2].map((i) => (i === k ? [0, 1, 2].map((j) => (j === k ? 1 : 0)) : randomProb(rng, 3, 10)));
    return {
      type: 'choice',
      prompt: L(T`<p>Eine Kette mit den Zuständen 1, 2 und 3 hat die Übergangsmatrix</p>\[P = ${matTex(M)}\]<p>Welcher Zustand ist absorbierend?</p>`,
        T`<p>A chain with the states 1, 2 and 3 has the transition matrix</p>\[P = ${matTex(M)}\]<p>Which state is absorbing?</p>`),
      options: [0, 1, 2].map((i) => ({
        value: i,
        label: stateWord(i + 1),
        why: i === k ? undefined : L(T`\(P_{${i + 1}${i + 1}} = ${tex(M[i][i])} < 1\): Die Kette kann Zustand ${i + 1} verlassen.`, T`\(P_{${i + 1}${i + 1}} = ${tex(M[i][i])} < 1\): the chain can leave state ${i + 1}.`)
      })),
      answer: k,
      hints: [L(T`Absorbierend heißt \(P_{ii} = 1\): Einmal dort, bleibt die Kette für immer.`, T`Absorbing means \(P_{ii} = 1\): once there, the chain stays for ever.`)],
      solution: L(T`Zeile ${k + 1} hat die 1 auf der Diagonale: \(P_{${k + 1}${k + 1}} = 1\). Zustand ${k + 1} ist absorbierend.`, T`Row ${k + 1} has the 1 on the diagonal: \(P_{${k + 1}${k + 1}} = 1\). State ${k + 1} is absorbing.`)
    };
  }

  // Difficulty 1: mean number of visits or returns from a return probability f.
  function meanVisitsTask(rng) {
    const f = rng.pick([0.5, 0.6, 0.75, 0.8, 0.9, 0.95]);
    const name = rng.pick([
      L('„flach“ (Inventar)', '“flat” (inventory)'),
      L('„vorn in der Warteschlange“', '“at the front of the queue”'),
      L('„eng“ (Spread)', '“narrow” (spread)')
    ]);
    const visits = rng.bernoulli(0.5);
    const v = 1 / (1 - f);
    const answer = visits ? v : clean(v - 1);
    return {
      prompt: L(T`<p>Der Zustand ${name} ist transient: Die Kette kehrt von dort mit Wahrscheinlichkeit \(f = ${tex(f)}\) zurück. Wie viele ${visits ? 'Besuche (den Start mitgezählt)' : 'Rückkehren (ohne den Start)'} gibt es im Mittel?</p>`,
        T`<p>The state ${name} is transient: the chain returns to it with probability \(f = ${tex(f)}\). How many ${visits ? 'visits (counting the start)' : 'returns (not counting the start)'} are there on average?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Jeder Besuch ist mit \(1 - f\) der letzte: Die Zahl der Besuche ist geometrisch verteilt mit Mittelwert \(\tfrac{1}{1 - f}\).`, T`Each visit is the last one with \(1 - f\): the number of visits is geometric with mean \(\tfrac{1}{1 - f}\).`)],
      solution: visits
        ? L(T`\(\tfrac{1}{1 - f} = \tfrac{1}{${tex(clean(1 - f))}} = ${tex(v, 3)}\) Besuche.`, T`\(\tfrac{1}{1 - f} = \tfrac{1}{${tex(clean(1 - f))}} = ${tex(v, 3)}\) visits.`)
        : L(T`\(\tfrac{1}{1 - f} = ${tex(v, 3)}\) Besuche, ohne den Start \(${tex(answer, 3)}\) Rückkehren.`, T`\(\tfrac{1}{1 - f} = ${tex(v, 3)}\) visits, so \(${tex(answer, 3)}\) returns without the start.`),
      mistakes: distinct(answer, [
        { value: visits ? clean(v - 1) : v, message: visits ? L('Das sind die Rückkehren. Mit dem Start ist es ein Besuch mehr.', 'Those are the returns. With the start there is one visit more.') : L('Das sind die Besuche mit dem Start. Gefragt sind die Rückkehren.', 'Those are the visits including the start. The question asks for the returns.') },
        { value: f, message: L('Das ist die Rückkehrwahrscheinlichkeit, keine Anzahl.', 'That is the return probability, not a number.') },
        { value: 1 / f, message: L(T`Nicht \(1/f\): Gezählt wird bis zum ersten Mal, dass keine Rückkehr kommt – mit \(1 - f\).`, T`Not \(1/f\): you count until the first time no return comes – with \(1 - f\).`) }
      ])
    };
  }

  // Difficulty 1: stationary distribution of a two-state chain.
  function twoStateStationaryTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    const [a, b] = rng.pick(NICE2);
    const P = chain2(a, b);
    const pi = [clean(b / (a + b)), clean(a / (a + b))];
    const k = rng.int(0, 1);
    return {
      prompt: chainIntro(ctx, P) + L(`<p>Wie groß ist die stationäre Wahrscheinlichkeit für „${ctx.s[k]}“?</p>`, `<p>What is the stationary probability of “${ctx.s[k]}”?</p>`),
      answer: pi[k],
      hints: [L(T`Strom hin = Strom zurück: \(\pi_1 \cdot ${tex(a)} = \pi_2 \cdot ${tex(b)}\), dazu \(\pi_1 + \pi_2 = 1\).`, T`Flow out = flow back: \(\pi_1 \cdot ${tex(a)} = \pi_2 \cdot ${tex(b)}\), plus \(\pi_1 + \pi_2 = 1\).`)],
      solution: L(T`\(\pi_1 \cdot ${tex(a)} = \pi_2 \cdot ${tex(b)}\) ergibt \(\pi = \left(\tfrac{${tex(b)}}{${tex(clean(a + b))}}${SEP}\tfrac{${tex(a)}}{${tex(clean(a + b))}}\right) = ${vecTex(pi, 3)}\).`,
        T`\(\pi_1 \cdot ${tex(a)} = \pi_2 \cdot ${tex(b)}\) gives \(\pi = \left(\tfrac{${tex(b)}}{${tex(clean(a + b))}}${SEP}\tfrac{${tex(a)}}{${tex(clean(a + b))}}\right) = ${vecTex(pi, 3)}\).`),
      mistakes: distinct(pi[k], [
        { value: pi[1 - k], message: L('Das ist die Wahrscheinlichkeit des anderen Zustands.', 'That is the probability of the other state.') },
        { value: k === 0 ? a / (a + b) : b / (a + b), message: L('Die Ströme stehen falsch herum: Häufig ist der Zustand, in den man leicht hineinkommt.', 'The flows are the wrong way round: the common state is the one that is easy to enter.') },
        { value: 0.5, message: L('Die beiden Zustände sind nicht gleich „klebrig“.', 'The two states are not equally “sticky”.') }
      ])
    };
  }

  // Difficulty 1: mean return time 1 / pi_j.
  function returnTimeTask(rng) {
    const p = rng.pick([0.05, 0.1, 0.125, 0.2, 0.25, 0.4]);
    const ctx = rng.pick([
      { de: ['das Orderbuch', 'dünn'], en: 'the order book is thin', one: L('dünnen Minute', 'thin minute'), unit: L('Minuten', 'minutes') },
      { de: ['der Spread', 'weit'], en: 'the spread is wide', one: L('weiten Sekunde', 'wide second'), unit: L('Sekunden', 'seconds') },
      { de: ['der Markt', 'hektisch'], en: 'the market is hectic', one: L('hektischen Minute', 'hectic minute'), unit: L('Minuten', 'minutes') }
    ]);
    const answer = clean(1 / p);
    return {
      prompt: L(`<p>Eine irreduzible Markov-Kette: Auf lange Sicht ist ${ctx.de[0]} in ${pct(p, 1)} der ${ctx.unit} ${ctx.de[1]}. Wie lange dauert es im Mittel von einer ${ctx.one} bis zur nächsten?</p>`,
        `<p>An irreducible Markov chain: in the long run ${ctx.en} in ${pct(p, 1)} of the ${ctx.unit}. On average, how long does it take from one ${ctx.one} to the next?</p>`),
      answer,
      unit: ctx.unit,
      percentHint: false,
      hints: [L(T`Mittlere Rückkehrzeit \(= 1/\pi_j\).`, T`Mean return time \(= 1/\pi_j\).`)],
      solution: T`\(1/${tex(p)} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: p, message: L('Das ist der Anteil, keine Zeit.', 'That is the share, not a time.') },
        { value: clean(answer - 1), message: L('So viele andere Zeitschritte liegen im Mittel dazwischen. Gefragt ist der ganze Abstand.', 'That many other time steps lie in between on average. The question asks for the whole gap.') },
        { value: 1 / (1 - p), message: L('Das ist die Rückkehrzeit für das Gegenteil.', 'That is the return time for the opposite.') }
      ])
    };
  }

  // Difficulty 2: three states in a line – cut equations.
  function lineStationaryTask(rng) {
    let a1;
    let b2;
    let a2;
    let b3;
    let pi;
    do {
      a1 = tenth(rng, 1, 5);
      b2 = tenth(rng, 1, 4);
      a2 = tenth(rng, 1, 4);
      b3 = tenth(rng, 1, 5);
      const w = [1, a1 / b2, (a1 * a2) / (b2 * b3)];
      const s = w[0] + w[1] + w[2];
      pi = w.map((x) => x / s);
    } while (b2 + a2 > 0.8 || Math.min(...pi) < 0.06 || Math.max(...pi.map((x) => Math.abs(x - 1 / 3))) < 0.03);
    const P = [[clean(1 - a1), a1, 0], [b2, clean(1 - b2 - a2), a2], [0, b3, clean(1 - b3)]];
    const ctx = rng.pick([
      { text: L('Ein Orderbuch ist jede Minute dünn, normal oder tief.', 'Each minute an order book is thin, normal or deep.'), s: BOOK_LABELS },
      { text: L('Das Inventar eines Market Makers ist jede Minute short, flach oder long.', 'Each minute a market maker’s inventory is short, flat or long.'), s: [SHORT, FLAT, LONG] },
      { text: L('Der Spread ist jede Sekunde 1, 2 oder 3 Ticks.', 'Each second the spread is 1, 2 or 3 ticks.'), s: TICK_LABELS }
    ]);
    const k = rng.int(0, 2);
    const r2 = a1 / b2;
    const r3 = a2 / b3;
    return {
      prompt: L(T`<p>${ctx.text} Reihenfolge: ${ctx.s.join(', ')}.</p>\[P = ${matTex(P)}\]<p>Wie groß ist die stationäre Wahrscheinlichkeit für „${ctx.s[k]}“?</p>`,
        T`<p>${ctx.text} Order: ${ctx.s.join(', ')}.</p>\[P = ${matTex(P)}\]<p>What is the stationary probability of “${ctx.s[k]}”?</p>`),
      answer: pi[k],
      hints: [
        L(T`Die Kette springt nur zu Nachbarn. Über jede Grenze gilt Strom hin = Strom zurück: \(\pi_1 P_{12} = \pi_2 P_{21}\), \(\pi_2 P_{23} = \pi_3 P_{32}\).`, T`The chain only jumps to neighbours. Across each border, flow out = flow back: \(\pi_1 P_{12} = \pi_2 P_{21}\), \(\pi_2 P_{23} = \pi_3 P_{32}\).`),
        L(T`Drücke \(\pi_2\) und \(\pi_3\) durch \(\pi_1\) aus und nutze die Summe 1.`, T`Express \(\pi_2\) and \(\pi_3\) through \(\pi_1\) and use the sum 1.`)
      ],
      solution: L(T`\(\pi_2 = \tfrac{${tex(a1)}}{${tex(b2)}}\,\pi_1\), \(\pi_3 = \tfrac{${tex(a2)}}{${tex(b3)}}\,\pi_2\). Normiert: \(\pi \approx ${vecTex(pi, 3)}\).`,
        T`\(\pi_2 = \tfrac{${tex(a1)}}{${tex(b2)}}\,\pi_1\), \(\pi_3 = \tfrac{${tex(a2)}}{${tex(b3)}}\,\pi_2\). Scaled to sum 1: \(\pi \approx ${vecTex(pi, 3)}\).`),
      mistakes: distinct(pi[k], [
        { value: 1 / 3, message: L('Gleich verteilt ist die Kette nicht – nutze die Ströme über die Grenzen.', 'The chain is not evenly spread – use the flows across the borders.') },
        { value: [1, r2, r2 * r3][k], message: L('Das ist das Gewicht vor der Normierung. Teile noch durch die Summe aller Gewichte.', 'That is the weight before scaling. Still divide by the sum of all weights.') }
      ])
    };
  }

  // Inventory with a stop: stays flat s0, else short/long; from there back g, stop r, stay 1 - g - r.
  function stopParams(rng) {
    const s0 = rng.pick([0.2, 0.3, 0.4, 0.5]);
    const g = rng.pick([0.4, 0.5, 0.6]);
    const r = rng.pick([0.05, 0.1]);
    const esc = g / (g + r);
    const f = s0 + (1 - s0) * esc;
    return { s0, g, r, esc, f, stay: clean(1 - g - r) };
  }
  const stopIntro = (q) => L(T`<p>Das Inventar eines Market Makers: Von flach aus bleibt es mit ${num(q.s0)} flach, sonst geht es nach short oder long. Von dort geht es mit ${num(q.g)} zurück nach flach, bleibt mit ${num(q.stay)} und wird mit ${num(q.r)} durch ein Risikolimit für immer gestoppt.</p>`,
    T`<p>A market maker’s inventory: from flat it stays flat with ${num(q.s0)}, otherwise it moves to short or long. From there it goes back to flat with ${num(q.g)}, stays with ${num(q.stay)} and is stopped for good by a risk limit with ${num(q.r)}.</p>`);

  // Difficulty 2: return probability of flat.
  function returnProbTask(rng) {
    const q = stopParams(rng);
    return {
      prompt: stopIntro(q) + L(T`<p>Wie groß ist die Rückkehrwahrscheinlichkeit \(f\) für flach?</p>`, T`<p>What is the return probability \(f\) of flat?</p>`),
      answer: q.f,
      hints: [
        L(T`Von short aus: flach vor dem Stopp mit \(\tfrac{${tex(q.g)}}{${tex(q.g)} + ${tex(q.r)}}\) – das Bleiben verzögert nur.`, T`From short: flat before the stop with \(\tfrac{${tex(q.g)}}{${tex(q.g)} + ${tex(q.r)}}\) – staying only delays.`),
        L('Zwei Wege zurück: sofort flach bleiben, oder erst short/long und dann zurück.', 'Two ways back: stay flat right away, or first short/long and then back.')
      ],
      solution: L(T`\(f = ${tex(q.s0)} + ${tex(clean(1 - q.s0))} \cdot \tfrac{${tex(q.g)}}{${tex(clean(q.g + q.r))}} \approx ${tex(q.f, 4)}\).`, T`\(f = ${tex(q.s0)} + ${tex(clean(1 - q.s0))} \cdot \tfrac{${tex(q.g)}}{${tex(clean(q.g + q.r))}} \approx ${tex(q.f, 4)}\).`),
      mistakes: distinct(q.f, [
        { value: q.s0, message: L('Das ist nur die sofortige Rückkehr.', 'That is only the immediate return.') },
        { value: (1 - q.s0) * q.esc, message: L('Sofort flach zu bleiben zählt auch als Rückkehr.', 'Staying flat right away also counts as a return.') },
        { value: q.s0 + (1 - q.s0) * q.g, message: L('Bleibt das Inventar short oder long, ist eine Rückkehr noch möglich: Nimm g/(g + r).', 'If the inventory stays short or long, a return is still possible: use g/(g + r).') },
        { value: q.esc, message: L('Das gilt ab short oder long. Von flach aus kommt der direkte Weg dazu.', 'That holds from short or long. From flat the direct way comes on top.') }
      ])
    };
  }

  // Difficulty 2: two steps of a two-state chain, compared with π.
  function twoStepTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    const a = tenth(rng, 1, 4);
    const b = tenth(rng, 1, 4);
    const P = chain2(a, b);
    const i = rng.int(0, 1);
    const j = rng.int(0, 1);
    const P2 = matPow(P, 2);
    const answer = P2[i][j];
    const pi = [b / (a + b), a / (a + b)];
    const o = 1 - i;
    return {
      prompt: chainIntro(ctx, P) + L(`<p>Gerade ist der Zustand „${ctx.s[i]}“. Wie wahrscheinlich ist „${ctx.s[j]}“ zwei Schritte später?</p>`, `<p>Right now the state is “${ctx.s[i]}”. How likely is “${ctx.s[j]}” two steps later?</p>`),
      answer,
      hints: [L('Summiere über beide Zwischenzustände: Produkt entlang jedes Wegs, dann addieren.', 'Sum over both intermediate states: product along each path, then add.')],
      solution: L(T`\((P^2)_{${i + 1}${j + 1}} = ${tex(P[i][i])} \cdot ${tex(P[i][j])} + ${tex(P[i][o])} \cdot ${tex(P[o][j])} = ${tex(answer)}\). Zum Vergleich: \(\pi = ${vecTex(pi, 3)}\) – nach zwei Schritten wirkt der Start noch nach.`,
        T`\((P^2)_{${i + 1}${j + 1}} = ${tex(P[i][i])} \cdot ${tex(P[i][j])} + ${tex(P[i][o])} \cdot ${tex(P[o][j])} = ${tex(answer)}\). For comparison: \(\pi = ${vecTex(pi, 3)}\) – after two steps the start still matters.`),
      mistakes: distinct(answer, [
        { value: pi[j], message: L('Das ist π. Nach zwei Schritten hängt die Verteilung noch vom Start ab.', 'That is π. After two steps the distribution still depends on the start.') },
        { value: P[i][j], message: L('Das ist der Wert nach einem Schritt.', 'That is the value after one step.') },
        { value: clean(P[i][i] * P[i][j]), message: L('Das ist nur der Weg, der erst im Startzustand bleibt.', 'That is only the path that first stays in the start state.') }
      ])
    };
  }

  // Four-state arrow patterns (allowed targets per row) for counting classes.
  const PATTERNS4 = [
    [[0, 1], [1, 2], [2, 3], [3, 0]],
    [[0, 1], [0, 1], [2, 3], [2, 3]],
    [[0, 1], [0, 1], [0, 2, 3], [3]],
    [[0, 1], [1, 2], [2, 3], [1, 3]],
    [[0, 1], [1, 2], [2, 3], [3]],
    [[0, 1, 2], [0, 1], [2, 3], [2, 3]]
  ];

  // Difficulty 2: number of communication classes of a 4-state chain.
  function classCountTask(rng) {
    const pattern = rng.pick(PATTERNS4);
    const base = pattern.map((targets) => {
      const probs = randomProb(rng, targets.length, 10);
      const row = [0, 0, 0, 0];
      targets.forEach((t, k) => { row[t] = probs[k]; });
      return row;
    });
    const perm = rng.shuffle([0, 1, 2, 3]);
    const Q = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
    base.forEach((row, i) => row.forEach((x, j) => { Q[perm[i]][perm[j]] = x; }));
    const classes = classesOf(Q);
    const answer = classes.length;
    const closed = classes.filter((c) => c.closed);
    return {
      prompt: L(T`<p>Wie viele Kommunikationsklassen hat diese Kette mit den Zuständen 1 bis 4?</p>\[P = ${matTex(Q)}\]`,
        T`<p>How many communication classes does this chain with the states 1 to 4 have?</p>\[P = ${matTex(Q)}\]`),
      answer,
      tol: INT,
      percentHint: false,
      hints: [L(T`Jeder Eintrag \(P_{ij} > 0\) ist ein Pfeil. Zwei Zustände gehören zur selben Klasse, wenn jeder den anderen erreicht.`, T`Every entry \(P_{ij} > 0\) is an arrow. Two states are in the same class if each reaches the other.`)],
      solution: L(T`Klassen: ${classes.map((c) => T`\(${setTex(c.states)}\)`).join(', ')}. Abgeschlossen: ${closed.map((c) => T`\(${setTex(c.states)}\)`).join(', ')}.`,
        T`Classes: ${classes.map((c) => T`\(${setTex(c.states)}\)`).join(', ')}. Closed: ${closed.map((c) => T`\(${setTex(c.states)}\)`).join(', ')}.`),
      mistakes: distinct(answer, [
        { value: closed.length, message: L('Du hast nur die abgeschlossenen Klassen gezählt. Auch Zustände, die die Kette verlassen kann, bilden Klassen.', 'You only counted the closed classes. States the chain can leave form classes too.') },
        { value: 4, message: L('Zustände, die sich gegenseitig erreichen, bilden zusammen eine Klasse.', 'States that reach each other form one class together.') },
        { value: 1, message: L('Nicht jeder Zustand erreicht jeden – prüfe beide Richtungen.', 'Not every state reaches every other – check both directions.') }
      ])
    };
  }

  // Difficulty 3: work backwards from π to a transition probability.
  function backwardsTask(rng) {
    // Pairs whose answer differs from both given numbers ([0.05; 0.2] would give b = 0.2 = w).
    const [a, w] = rng.pick([[0.1, 0.2], [0.2, 0.25], [0.15, 0.25], [0.1, 0.4], [0.05, 0.1], [0.1, 0.25], [0.2, 0.4], [0.05, 0.25]]);
    const b = clean((a * (1 - w)) / w);
    return {
      prompt: L(`<p>Ein Market Maker misst: Auf lange Sicht ist der Spread in ${pct(w, 0)} der Sekunden weit. Ein enger Spread wird pro Sekunde mit ${num(a)} weit. Er modelliert den Spread als Markov-Kette mit den Zuständen eng und weit.</p><p>Mit welcher Wahrscheinlichkeit wird ein weiter Spread in der nächsten Sekunde eng?</p>`,
        `<p>A market maker measures: in the long run the spread is wide in ${pct(w, 0)} of the seconds. A narrow spread turns wide with ${num(a)} per second. The spread is modelled as a Markov chain with the states narrow and wide.</p><p>With what probability does a wide spread turn narrow in the next second?</p>`),
      answer: b,
      hints: [L(T`Im Gleichgewicht: \(\pi_{\text{eng}} \cdot P(\text{eng} \to \text{weit}) = \pi_{\text{weit}} \cdot P(\text{weit} \to \text{eng})\).`, T`In equilibrium: \(\pi_{\text{narrow}} \cdot P(\text{narrow} \to \text{wide}) = \pi_{\text{wide}} \cdot P(\text{wide} \to \text{narrow})\).`)],
      solution: L(T`\(${tex(clean(1 - w))} \cdot ${tex(a)} = ${tex(w)} \cdot b\), also \(b = ${tex(b)}\).`, T`\(${tex(clean(1 - w))} \cdot ${tex(a)} = ${tex(w)} \cdot b\), so \(b = ${tex(b)}\).`),
      mistakes: distinct(b, [
        { value: a, message: L('Das ist die Gegenrichtung, eng → weit.', 'That is the other direction, narrow → wide.') },
        { value: w, message: L('Das ist der langfristige Anteil, keine Übergangswahrscheinlichkeit.', 'That is the long-run share, not a transition probability.') },
        { value: (a * w) / (1 - w), message: L('Die Anteile stehen falsch herum: Der Strom eng → weit ist (Anteil eng) mal a.', 'The shares are the wrong way round: the flow narrow → wide is (share narrow) times a.') }
      ])
    };
  }

  // Difficulty 3: expected number of hectic minutes ahead, given hectic now.
  function futureMinutesTask(rng) {
    const a = rng.pick([0.02, 0.04, 0.05, 0.08, 0.1]);
    const b = rng.pick([0.05, 0.1, 0.15, 0.2]);
    const m = rng.int(2, 3);
    const P = chain2(a, b);
    const probs = [];
    for (let n = 1; n <= m; n += 1) probs.push(iterate([0, 1], P, n)[1]);
    const answer = clean(probs.reduce((s, x) => s + x, 0));
    const piH = a / (a + b);
    return {
      prompt: L(T`<p>Ein Markt ist jede Minute ruhig oder hektisch (Reihenfolge ruhig, hektisch):</p>\[P = ${matTex(P)}\]<p>Gerade ist er hektisch. Ein Market Maker plant die nächsten ${m} Minuten. Wie viele davon sind im Mittel hektisch?</p>`,
        T`<p>A market is calm or hectic every minute (order calm, hectic):</p>\[P = ${matTex(P)}\]<p>Right now it is hectic. A market maker plans the next ${m} minutes. On average, how many of them are hectic?</p>`),
      answer,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Linearität: Summe der Wahrscheinlichkeiten \(P(\text{hektisch in Minute } n)\) für \(n = 1, \dots, ${m}\).`, T`Linearity: sum of the probabilities \(P(\text{hectic in minute } n)\) for \(n = 1, \dots, ${m}\).`),
        L(T`Jede Minute: \(p_{n+1} = p_n P\), Start \(p_0 = ${vecTex([0, 1])}\).`, T`Each minute: \(p_{n+1} = p_n P\), start \(p_0 = ${vecTex([0, 1])}\).`)
      ],
      solution: L(T`\(${probs.map((x) => tex(x, 4)).join(' + ')} \approx ${tex(answer, 3)}\). Mit π gerechnet wären es nur \(${m} \cdot ${tex(piH, 3)} \approx ${tex(m * piH, 3)}\).`,
        T`\(${probs.map((x) => tex(x, 4)).join(' + ')} \approx ${tex(answer, 3)}\). Using π it would only be \(${m} \cdot ${tex(piH, 3)} \approx ${tex(m * piH, 3)}\).`),
      mistakes: distinct(answer, [
        { value: m * piH, message: L('Das nutzt π – aber der Markt ist jetzt hektisch.', 'That uses π – but the market is hectic now.') },
        { value: m * P[1][1], message: L('Ab Minute 2 sinkt die Chance; jede Minute braucht ihr eigenes pₙ.', 'From minute 2 on the chance falls; each minute needs its own pₙ.') },
        { value: P[1][1], message: L('Das ist nur die erste Minute.', 'That is only the first minute.') }
      ])
    };
  }

  // Difficulty 3: mean number of visits to flat (or returns) before the stop.
  function visitsBeforeStopTask(rng) {
    const q = stopParams(rng);
    const v = 1 / (1 - q.f);
    const visits = rng.bernoulli(0.5);
    const answer = visits ? v : v - 1;
    return {
      prompt: stopIntro(q) + L(`<p>Der Tag beginnt flach. Wie viele ${visits ? 'Besuche in flach (den Start mitgezählt)' : 'Rückkehren nach flach (ohne den Start)'} gibt es im Mittel, bis der Stopp greift?</p>`,
        `<p>The day starts flat. On average, how many ${visits ? 'visits to flat (counting the start)' : 'returns to flat (not counting the start)'} are there before the stop hits?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`Rückkehrwahrscheinlichkeit: \(f = s_0 + (1 - s_0)\,\tfrac{g}{g + r}\).`, T`Return probability: \(f = s_0 + (1 - s_0)\,\tfrac{g}{g + r}\).`),
        L(T`Die Besuche sind geometrisch verteilt: im Mittel \(\tfrac{1}{1 - f}\).`, T`The visits are geometric: \(\tfrac{1}{1 - f}\) on average.`)
      ],
      solution: L(T`\(f = ${tex(q.s0)} + ${tex(clean(1 - q.s0))} \cdot \tfrac{${tex(q.g)}}{${tex(clean(q.g + q.r))}} \approx ${tex(q.f, 4)}\), also \(\tfrac{1}{1 - f} \approx ${tex(v, 3)}\) Besuche${visits ? '' : T` und \(${tex(v - 1, 3)}\) Rückkehren`}.`,
        T`\(f = ${tex(q.s0)} + ${tex(clean(1 - q.s0))} \cdot \tfrac{${tex(q.g)}}{${tex(clean(q.g + q.r))}} \approx ${tex(q.f, 4)}\), so \(\tfrac{1}{1 - f} \approx ${tex(v, 3)}\) visits${visits ? '' : T` and \(${tex(v - 1, 3)}\) returns`}.`),
      mistakes: distinct(answer, [
        { value: visits ? v - 1 : v, message: visits ? L('Das sind die Rückkehren; mit dem Start ist es ein Besuch mehr.', 'Those are the returns; with the start there is one visit more.') : L('Das sind die Besuche mit dem Start.', 'Those are the visits including the start.') },
        { value: 1 / (1 - q.s0), message: L('Das zählt nur das sofortige Flachbleiben. Auch über short und long kommt das Inventar zurück.', 'That only counts staying flat right away. The inventory also comes back via short and long.') },
        { value: q.f, message: L('Das ist die Rückkehrwahrscheinlichkeit, keine Anzahl.', 'That is the return probability, not a number.') }
      ])
    };
  }

  // Difficulty 3: which chain converges to one distribution from every start?
  function convergeChoiceTask(rng) {
    const q = tenth(rng, 3, 7);
    const per = rng.bernoulli(0.5) ? [[0, 1], [1, 0]] : [[0, 1, 0], [q, 0, clean(1 - q)], [0, 1, 0]];
    const mid = randomProb(rng, 3, 10);
    const red = [[1, 0, 0], mid, [0, 0, 1]];
    const a = tenth(rng, 1, 9);
    const b = tenth(rng, 1, 9);
    const good = chain2(a, b);
    const pi = [b / (a + b), a / (a + b)];
    const options = rng.shuffle([
      { value: 'per', label: T`\(${matTex(per)}\)`, why: L(T`Periodisch: Die Kette springt in festem Takt, \(p_n\) wechselt ständig hin und her.`, T`Periodic: the chain jumps in a fixed rhythm, and \(p_n\) keeps switching back and forth.`) },
      { value: 'red', label: T`\(${matTex(red)}\)`, why: L(T`Zwei absorbierende Zustände: Wohin \(p_n\) strebt, hängt vom Start ab.`, T`Two absorbing states: where \(p_n\) heads depends on the start.`) },
      { value: 'ok', label: T`\(${matTex(good)}\)` }
    ]);
    return {
      type: 'choice',
      prompt: L(T`<p>Bei welcher Kette strebt \(p_n\) von <strong>jedem</strong> Start aus gegen dieselbe Verteilung?</p>`, T`<p>For which chain does \(p_n\) tend to the same distribution from <strong>every</strong> start?</p>`),
      options,
      answer: 'ok',
      hints: [L('Gesucht ist eine Kette, die irreduzibel ist und keinen festen Takt hat (aperiodisch).', 'You need a chain that is irreducible and has no fixed rhythm (aperiodic).')],
      solution: L(T`Nur \(${matTex(good)}\) ist irreduzibel und aperiodisch (alle Einträge positiv): \(p_n \to \pi = ${vecTex(pi, 3)}\) von jedem Start aus. Die periodische Kette springt im Takt, die Kette mit zwei absorbierenden Zuständen landet je nach Start woanders.`,
        T`Only \(${matTex(good)}\) is irreducible and aperiodic (all entries positive): \(p_n \to \pi = ${vecTex(pi, 3)}\) from every start. The periodic chain jumps in rhythm, and the chain with two absorbing states ends up elsewhere depending on the start.`)
    };
  }

  SL.registerPractice(AREA, 5, [
    { difficulty: 1, gen: absorbingTask },
    { difficulty: 1, gen: meanVisitsTask },
    { difficulty: 1, gen: twoStateStationaryTask },
    { difficulty: 1, gen: returnTimeTask },
    { difficulty: 2, gen: lineStationaryTask },
    { difficulty: 2, gen: returnProbTask },
    { difficulty: 2, gen: twoStepTask },
    { difficulty: 2, gen: classCountTask },
    { difficulty: 3, gen: backwardsTask },
    { difficulty: 3, gen: futureMinutesTask },
    { difficulty: 3, gen: visitsBeforeStopTask },
    { difficulty: 3, gen: convergeChoiceTask }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    const r3 = (x) => Math.round(x * 1000) / 1000;
    // A calm/hectic market: stays calm with c, stays hectic with h.
    const randomRegime = (rng) => {
      const c = rng.pick([0.9, 0.95, 0.96, 0.98]);
      const h = rng.pick([0.8, 0.85, 0.9]);
      return { c, h, a: r3(1 - c), b: r3(1 - h) };
    };
    const regimeText = (m) => L(T`Der Markt ist jede Minute ruhig oder hektisch. Im Markov-Modell bleibt er ruhig mit \(${tex(m.c)}\) und hektisch mit \(${tex(m.h)}\).`,
      T`Each minute the market is calm or hectic. In the Markov model it stays calm with probability \(${tex(m.c)}\) and hectic with \(${tex(m.h)}\).`);
    // P(hectic in minute n), starting hectic.
    const hecticPath = (m, n) => {
      const out = [];
      let p = 1;
      for (let k = 1; k <= n; k += 1) { p = p * m.h + (1 - p) * m.a; out.push(p); }
      return out;
    };

    // Direct application: the plan for the whole day from the stationary distribution.
    const mmDayPlan = (rng) => {
      const m = randomRegime(rng);
      const D = rng.pick([390, 480]);
      const pi = m.a / (m.a + m.b);
      const answer = D * pi;
      return {
        prompt: L(T`<p>${regimeText(m)} In hektischen Minuten quotest du breiter. Wie viele der ${D} Handelsminuten eines Tages sind auf lange Sicht im Mittel hektisch?</p>`,
          T`<p>${regimeText(m)} In hectic minutes you quote wider. In the long run, how many of the ${D} trading minutes of a day are hectic on average?</p>`),
        answer,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        hints: [
          L(T`Im Gleichgewicht gleichen sich die Ströme aus: \(\pi_{\text{ruhig}} \cdot ${tex(m.a)} = \pi_{\text{hektisch}} \cdot ${tex(m.b)}\).`, T`In equilibrium the flows balance: \(\pi_{\text{calm}} \cdot ${tex(m.a)} = \pi_{\text{hectic}} \cdot ${tex(m.b)}\).`),
          L(T`Daraus \(\pi_{\text{hektisch}} = \tfrac{${tex(m.a)}}{${tex(m.a)} + ${tex(m.b)}}\); mal ${D} Minuten.`, T`So \(\pi_{\text{hectic}} = \tfrac{${tex(m.a)}}{${tex(m.a)} + ${tex(m.b)}}\); times ${D} minutes.`)
        ],
        solution: L(T`\(\pi_{\text{hektisch}} = \tfrac{${tex(m.a)}}{${tex(m.a + m.b)}} \approx ${tex(pi, 3)}\), also im Mittel \(${D} \cdot ${tex(pi, 3)} \approx ${tex(answer, 1)}\) hektische Minuten.`,
          T`\(\pi_{\text{hectic}} = \tfrac{${tex(m.a)}}{${tex(m.a + m.b)}} \approx ${tex(pi, 3)}\), so on average \(${D} \cdot ${tex(pi, 3)} \approx ${tex(answer, 1)}\) hectic minutes.`),
        mistakes: distinct(answer, [
          { value: D * m.b / (m.a + m.b), message: L('Vertauscht: Das ist die Zahl der ruhigen Minuten.', 'Swapped: that is the number of calm minutes.') },
          { value: D / 2, message: L('Die beiden Zustände sind nicht gleich häufig: Nutze den Ausgleich der Ströme.', 'The two states are not equally frequent: use the balance of flows.') },
          { value: D * (1 - m.h), message: L(T`\(${tex(m.b)}\) ist die Wahrscheinlichkeit, hektisch zu verlassen – kein Zeitanteil.`, T`\(${tex(m.b)}\) is the probability of leaving hectic – not a share of time.`) }
        ])
      };
    };

    // Two steps: right after a shock the start still matters.
    const mmAfterShock = (rng) => {
      const m = randomRegime(rng);
      const answer = m.h * m.h + m.b * m.a;
      const pi = m.a / (m.a + m.b);
      return {
        prompt: L(T`<p>${regimeText(m)} Gerade kam eine große Nachricht, der Markt ist jetzt hektisch. Wie wahrscheinlich ist er in 2 Minuten hektisch?</p>`,
          T`<p>${regimeText(m)} Big news has just come out, and the market is hectic now. How likely is it to be hectic in 2 minutes?</p>`),
        answer,
        hints: [
          L('Zwei Wege führen von hektisch nach hektisch: über hektisch oder über ruhig.', 'Two paths lead from hectic to hectic: via hectic or via calm.'),
          L(T`\(${tex(m.h)} \cdot ${tex(m.h)} + ${tex(m.b)} \cdot ${tex(m.a)}\).`, T`\(${tex(m.h)} \cdot ${tex(m.h)} + ${tex(m.b)} \cdot ${tex(m.a)}\).`)
        ],
        solution: L(T`\(${tex(m.h)} \cdot ${tex(m.h)} + ${tex(m.b)} \cdot ${tex(m.a)} = ${tex(answer, 4)}\) – weit über dem langfristigen Anteil \(\pi_{\text{hektisch}} \approx ${tex(pi, 3)}\).`,
          T`\(${tex(m.h)} \cdot ${tex(m.h)} + ${tex(m.b)} \cdot ${tex(m.a)} = ${tex(answer, 4)}\) – far above the long-run share \(\pi_{\text{hectic}} \approx ${tex(pi, 3)}\).`),
        mistakes: distinct(answer, [
          { value: pi, message: L('Das ist π, der Zeitanteil auf lange Sicht. Direkt nach dem Schock zählt der Start.', 'That is π, the long-run share of time. Right after the shock the start matters.') },
          { value: m.h * m.h, message: L('Das ist nur der Weg hektisch → hektisch → hektisch. Auch der Weg über ruhig zählt.', 'That is only the path hectic → hectic → hectic. The path via calm counts too.') },
          { value: m.h, message: L('Das ist ein Schritt. Gefragt sind zwei Minuten.', 'That is one step. The question asks about two minutes.') }
        ])
      };
    };

    // Small decision: how many of the next minutes should you plan as hectic?
    const mmWideMinutes = (rng) => {
      const m = randomRegime(rng);
      const path = hecticPath(m, 3);
      const answer = path[0] + path[1] + path[2];
      const pi = m.a / (m.a + m.b);
      return {
        prompt: L(T`<p>${regimeText(m)} Der Markt ist jetzt hektisch. In jeder hektischen Minute quotest du breit. In wie vielen der nächsten 3 Minuten quotest du im Mittel breit?</p>`,
          T`<p>${regimeText(m)} The market is hectic now. In each hectic minute you quote wide. In how many of the next 3 minutes do you quote wide on average?</p>`),
        answer,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        hints: [
          L(T`Rechne \(p_n = P(\text{hektisch in Minute } n)\) Schritt für Schritt: \(p_{n+1} = p_n \cdot ${tex(m.h)} + (1 - p_n) \cdot ${tex(m.a)}\).`, T`Work out \(p_n = P(\text{hectic in minute } n)\) step by step: \(p_{n+1} = p_n \cdot ${tex(m.h)} + (1 - p_n) \cdot ${tex(m.a)}\).`),
          L(T`Erwartete Anzahl hektischer Minuten \(= p_1 + p_2 + p_3\).`, T`Expected number of hectic minutes \(= p_1 + p_2 + p_3\).`)
        ],
        solution: L(T`\(p_1 = ${tex(path[0], 4)}\), \(p_2 \approx ${tex(path[1], 4)}\), \(p_3 \approx ${tex(path[2], 4)}\), zusammen \(\approx ${tex(answer, 3)}\) Minuten. Mit π hättest du nur \(3 \cdot ${tex(pi, 3)} \approx ${tex(3 * pi, 2)}\) geplant.`,
          T`\(p_1 = ${tex(path[0], 4)}\), \(p_2 \approx ${tex(path[1], 4)}\), \(p_3 \approx ${tex(path[2], 4)}\), together \(\approx ${tex(answer, 3)}\) minutes. With π you would have planned only \(3 \cdot ${tex(pi, 3)} \approx ${tex(3 * pi, 2)}\).`),
        mistakes: distinct(answer, [
          { value: 3 * pi, message: L('Das rechnet mit π. Der Markt ist aber jetzt hektisch, und das wirkt noch nach.', 'That uses π. But the market is hectic now, and that still matters.') },
          { value: 3 * m.h, message: L(T`Nach der ersten Minute kann der Markt schon ruhig sein: Rechne \(p_2\) und \(p_3\) über beide Zustände.`, T`After the first minute the market may already be calm: work out \(p_2\) and \(p_3\) via both states.`) },
          { value: m.h + m.h * m.h + Math.pow(m.h, 3), message: L('Das zählt nur die Wege, die durchgehend hektisch bleiben. Der Markt kann auch über ruhig zurückkommen.', 'That only counts paths that stay hectic throughout. The market can also come back via calm.') }
        ])
      };
    };

    const pH = REGIME_PI[1];
    const twoMin = REGIME[1][1] * REGIME[1][1] + REGIME[1][0] * REGIME[0][1];
    SL.registerBridge(AREA, 5, {
      title: L('Tagesplan oder Reaktion auf einen Schock?', 'Planning the day or reacting to a shock?'),
      summary: L('Die stationäre Verteilung sagt dir, wie viel Zeit der Markt auf lange Sicht in jedem Zustand verbringt – aber nicht, was direkt nach einem Schock wahrscheinlich ist.',
        'The stationary distribution tells you how much time the market spends in each state in the long run – but not what is likely right after a shock.'),
      situation: L(T`<p>Der Markt ist jede Minute ruhig oder hektisch; in hektischen Minuten quotest du breiter. Für den Tagesplan willst du wissen, wie viele der 480 Handelsminuten hektisch sein werden. Doch gerade kam eine große Nachricht, der Markt ist hektisch. Womit planst du die nächsten Minuten?</p>`,
        T`<p>Each minute the market is calm or hectic; in hectic minutes you quote wider. For your plan of the day you want to know how many of the 480 trading minutes will be hectic. But big news has just come out, and the market is hectic. How do you plan the next few minutes?</p>`),
      contributes: L(T`<p>Bleibt der Markt ruhig mit \(${tex(REGIME[0][0])}\) und hektisch mit \(${tex(REGIME[1][1])}\), ist die stationäre Verteilung \(\pi = \left(\tfrac23;\ \tfrac13\right)\): Im Mittel sind \(480 \cdot \tfrac13 = ${tex(480 * pH)}\) Minuten des Tages hektisch. Direkt nach dem Schock zählt aber der Start. Die nächste Minute ist mit \(${tex(REGIME[1][1])}\) hektisch, die übernächste mit \[${tex(REGIME[1][1])} \cdot ${tex(REGIME[1][1])} + ${tex(REGIME[1][0])} \cdot ${tex(REGIME[0][1])} = ${tex(twoMin)}\] – weit über \(\tfrac13\). π ist ein Zeitanteil, nicht die Verteilung jetzt.</p>`,
        T`<p>If the market stays calm with probability \(${tex(REGIME[0][0])}\) and hectic with \(${tex(REGIME[1][1])}\), the stationary distribution is \(\pi = \left(\tfrac23, \tfrac13\right)\): on average \(480 \cdot \tfrac13 = ${tex(480 * pH)}\) minutes of the day are hectic. Right after the shock, though, the start matters. The next minute is hectic with probability \(${tex(REGIME[1][1])}\), the one after with \[${tex(REGIME[1][1])} \cdot ${tex(REGIME[1][1])} + ${tex(REGIME[1][0])} \cdot ${tex(REGIME[0][1])} = ${tex(twoMin)}\] – far above \(\tfrac13\). π is a share of time, not the distribution right now.</p>`),
      later: L(T`<p>Das Avellaneda–Stoikov-Modell in Prozesse 8 rechnet mit festem σ. Dort siehst du, was passiert, wenn σ an einem ruhigen Vormittag geschätzt wurde und der Markt dann unruhig wird: ein Modellfehler. Ruhige und hektische Regime als Markov-Kette sind eine naheliegende Erweiterung.</p>`,
        T`<p>The Avellaneda–Stoikov model in Processes 8 works with a fixed σ. There you see what happens when σ was estimated on a calm morning and the market then turns restless: a model error. Calm and hectic regimes as a Markov chain are a natural extension.</p>`),
      tasks: [mmDayPlan, mmAfterShock, mmWideMinutes]
    });
  }
})(window.SL = window.SL || {});
