/* Werkzeuge, Level 8: Matrizen in Aktion. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num } = SL.fmt;
  const AREA = 'werkzeuge';

  // ---------- Small matrices (distributions are row vectors, one step is p -> pP) ----------

  const mulVec = (p, P) => P[0].map((_, j) => p.reduce((s, x, i) => s + x * P[i][j], 0));
  const mulMat = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
  function matPow(P, n) {
    let M = P;
    for (let i = 1; i < n; i += 1) M = mulMat(M, P);
    return M;
  }
  function iterate(p, P, n) {
    let q = p;
    for (let i = 0; i < n; i += 1) q = mulVec(q, P);
    return q;
  }
  // Fixed vector by iterating long enough; every chain used here converges quickly.
  function fixedVector(P) {
    let p = P.map(() => 1 / P.length);
    for (let i = 0; i < 3000; i += 1) p = mulVec(p, P);
    return p;
  }
  const round2 = (x) => Math.round(x * 100) / 100;
  // Two states with a = P(1 -> 2) and b = P(2 -> 1).
  const chain2 = (a, b) => [[round2(1 - a), a], [b, round2(1 - b)]];
  const pi2 = (a, b) => [b / (a + b), a / (a + b)];
  const maxDev = (p, q) => Math.max(...p.map((x, i) => Math.abs(x - q[i])));
  function stepsBelow(P, p0, pi, eps) {
    let p = p0;
    let n = 0;
    while (maxDev(p, pi) >= eps && n < 500) {
      p = mulVec(p, P);
      n += 1;
    }
    return n;
  }
  // A stickier chain: with probability s it stays put, otherwise it follows P.
  const sticky = (P, s) => P.map((row, i) => row.map((x, j) => (1 - s) * x + (i === j ? s : 0)));

  // ---------- Notation ----------

  // German separates vector entries with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const cell = (x, d) => (typeof x === 'string' ? x : tex(x, d));
  const vecTex = (v, d) => '(' + v.map((x) => cell(x, d)).join(SEP) + ')';
  const matTex = (M, d) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => cell(x, d)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  const vecText = (v, d) => '(' + v.map((x) => num(x, d === undefined ? 2 : d).replace('-', '−')).join(L('; ', ', ')) + ')';
  const seqText = (xs, d) => xs.map((x) => num(x, d)).join(L('; ', ', '));
  const THIRDS = T`\left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)`;

  // Transition table with state names: rows = now (from), columns = next step (to).
  function matTable(M, labels, d) {
    const digits = d === undefined ? 2 : d;
    return '<div class="table-scroll"><table class="two-way"><thead><tr><th class="tw-total">' + L('von ↓<br>nach →', 'from ↓<br>to →') + '</th>' +
      labels.map((s) => '<th>' + s + '</th>').join('') + '</tr></thead><tbody>' +
      M.map((row, i) => '<tr><th>' + labels[i] + '</th>' + row.map((x) => '<td>' + num(x, digits) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }

  // Fixed values for a `given` box: a lead sentence and a small table whose rows start with a header cell.
  const givenTable = (lead, head, rows) => lead +
    '<div class="table-scroll"><table class="stat-table"><thead><tr>' + head.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>';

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

  // ---------- Widgets ----------

  const COLS = ['c-emp', 'c-theory', 'c-alt'];

  /*
   * Iterates p, pP, pP², … and shows the entries over the steps plus a table of the latest values.
   * o: { P, labels, starts: [{ label, p }], target, pi, sim }
   * Only a sim card passes sim: true – api.done() on another card would show its explanation early.
   */
  function iterateWidget(el, api, o) {
    const target = o.target || 8;
    const MAX = 30;
    let startIdx = 0;
    let hist = [];
    const chartEl = h('div', { class: 'chart-wrap' });
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const stepBtn = SL.ui.button(L('Nächster Schritt (· P)', 'Next step (· P)'), () => step(), 'btn-primary');
    const resetBtn = SL.ui.button(L('Von vorn', 'Start again'), () => reset());
    const parts = [];
    if (o.starts.length > 1) {
      parts.push(SL.ui.segmented({
        label: L('Start', 'Start'),
        options: o.starts.map((s, i) => ({ value: i, label: s.label })),
        value: 0,
        onChange: (v) => {
          startIdx = v;
          reset();
        }
      }).el);
    }
    const legend = o.labels.map((lab, i) => ({ cls: COLS[i], label: lab }));
    if (o.pi) legend.push({ cls: 'c-muted', label: L('gestrichelt: Fixvektor', 'dashed: fixed vector') });
    parts.push(h('div', { class: 'sim-buttons' }, stepBtn, resetBtn), chartEl, SL.ui.legend(legend), tableEl, goal);
    el.append(...parts);

    function reset() {
      hist = [o.starts[startIdx].p.slice()];
      draw();
    }

    function step() {
      if (hist.length - 1 >= MAX) {
        goal.textContent = L('Genug gerechnet – weitere Schritte ändern fast nichts mehr.', 'That will do – further steps change almost nothing.');
        return;
      }
      hist.push(mulVec(hist[hist.length - 1], o.P));
      draw();
      if (o.sim && hist.length - 1 >= target) api.done();
    }

    function draw() {
      const n = hist.length - 1;
      clear(chartEl);
      const c = SL.Chart(chartEl, {
        x: [0, Math.max(target, n)],
        y: [-0.03, 1.05],
        height: 190,
        integerX: true,
        xLabel: L('Schritt n', 'step n'),
        yTicks: [0, 0.25, 0.5, 0.75, 1],
        yFormat: (v) => num(v, 2)
      });
      if (o.pi) o.pi.forEach((v, i) => c.hline(v, { cls: COLS[i] }));
      o.labels.forEach((_, i) => {
        const pts = hist.map((p, j) => [j, p[i]]);
        c.line(pts, { cls: COLS[i] });
        c.dots(pts, { cls: COLS[i], r: 3 });
      });
      clear(tableEl);
      const rows = hist.map((p, j) => [String(j)].concat(p.map((x) => num(x, 3)))).slice(-5);
      tableEl.appendChild(SL.ui.statTable(['n'].concat(o.labels), rows));
      if (o.sim) {
        goal.textContent = n < target
          ? L('Noch ' + (target - n) + (target - n === 1 ? ' Schritt' : ' Schritte') + ' bis zum Ziel.', (target - n) + (target - n === 1 ? ' more step' : ' more steps') + ' to go.')
          : L('Ziel erreicht – du kannst weiterrechnen.', 'Goal reached – you can keep going.');
      } else {
        goal.textContent = '';
      }
    }
    reset();
  }

  // Slider for n; shows the matrix power Pⁿ as a table.
  function powerWidget(el, P, labels) {
    const box = h('div');
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Exponent n in P<sup>n</sup>', 'Exponent n in P<sup>n</sup>'), min: 1, max: 10, step: 1, value: 1, format: (v) => String(v), onInput: draw });
    el.append(s.el, box, out);
    function draw(v) {
      const n = Math.round(v);
      const M = matPow(P, n);
      clear(box);
      box.appendChild(h('div', { html: matTable(M, labels, 3) }));
      const diff = Math.max(...M[0].map((x, j) => Math.abs(x - M[1][j])));
      out.textContent = L('Größter Unterschied zwischen den beiden Zeilen: ', 'Largest difference between the two rows: ') + num(diff, 3);
    }
    draw(1);
  }

  // Two venues with 1200 traders: 10 % switch from A to B, 30 % from B to A each day.
  function balanceWidget(el) {
    const N = 1200;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Händler heute bei A', 'Traders at A today'), min: 0, max: N, step: 50, value: 600, format: (v) => String(v), onInput: draw });
    el.append(s.el, box, out);
    function draw(v) {
      const x = Math.round(v);
      const away = Math.round(0.1 * x);
      const back = Math.round(0.3 * (N - x));
      clear(box);
      SL.Chart(box, { x: [-0.7, 1.7], y: [0, 400], height: 180, xTicks: [0, 1], xFormat: (t) => (t === 0 ? 'A → B' : 'B → A'), yTicks: [0, 100, 200, 300, 400], yLabel: L('Wechsler pro Tag', 'switchers per day') })
        .bars([{ x: 0, y: away }], { cls: 'c-emp', width: 0.6 })
        .bars([{ x: 1, y: back }], { cls: 'c-theory', width: 0.6 })
        .text(0, away + 20, String(away), { anchor: 'middle' })
        .text(1, back + 20, String(back), { anchor: 'middle' });
      const tomorrow = x - away + back;
      out.textContent = L('Morgen bei A: ' + x + ' − ' + away + ' + ' + back + ' = ' + tomorrow, 'At A tomorrow: ' + x + ' − ' + away + ' + ' + back + ' = ' + tomorrow) +
        (tomorrow === x ? L(' – unverändert!', ' – unchanged!') : '');
    }
    draw(600);
  }

  // Draws v (blue) and vM (orange) for a direction chosen with the slider.
  const MDIR = [[2, 1], [1, 2]];
  function dashLast(chart) {
    const paths = chart.svg.querySelectorAll('path.line');
    if (paths.length) paths[paths.length - 1].setAttribute('stroke-dasharray', '5 5');
  }
  function directionWidget(el) {
    const box = h('div', { class: 'chart-wrap', style: 'max-width: 340px' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Richtung von v', 'Direction of v'), min: 0, max: 175, step: 5, value: 20, format: (v) => v + '°', onInput: draw });
    el.append(s.el, box, SL.ui.legend([{ cls: 'c-emp', label: 'v' }, { cls: 'c-theory', label: 'vM' }, { cls: 'c-muted', label: L('Gerade durch v (gestrichelt)', 'line through v (dashed)') }]), out);
    function draw(deg) {
      const t = (deg * Math.PI) / 180;
      const v = [Math.cos(t), Math.sin(t)];
      const w = mulVec(v, MDIR);
      const R = 3.4;
      clear(box);
      const size = Math.min(340, box.clientWidth || 340);
      const c = SL.Chart(box, { x: [-R, R], y: [-R, R], width: size, height: size, margin: { top: 10, right: 10, bottom: 26, left: 26 }, xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-3, -2, -1, 0, 1, 2, 3] });
      c.segments([{ x1: -R, x2: R, y: 0, cls: 'c-muted' }]);
      c.marks([0], { cls: 'c-muted', lo: -R, hi: R });
      c.line([[-5 * v[0], -5 * v[1]], [5 * v[0], 5 * v[1]]], { cls: 'c-muted' });
      dashLast(c);
      c.line([[0, 0], w], { cls: 'c-theory' });
      c.dots([w], { cls: 'c-theory', r: 4.5 });
      c.line([[0, 0], v], { cls: 'c-emp' });
      c.dots([v], { cls: 'c-emp', r: 4.5 });
      const angle = (Math.atan2(v[0] * w[1] - v[1] * w[0], v[0] * w[0] + v[1] * w[1]) * 180) / Math.PI;
      const coords = 'v = ' + vecText(v, 2) + '; vM = ' + vecText(w, 2) + '; ';
      out.textContent = coords + (Math.abs(angle) < 0.5
        ? L('vM zeigt in dieselbe Richtung wie v: nur gestreckt, Faktor ', 'vM points the same way as v: only scaled, factor ') + num(Math.hypot(w[0], w[1]), 2)
        : L('vM ist gegenüber v um ' + num(Math.abs(angle), 0) + '° gedreht.', 'vM is turned by ' + num(Math.abs(angle), 0) + '° relative to v.'));
    }
    draw(20);
  }

  // ---------- Lesson 1: matrix powers ----------

  const CALM = L('ruhig', 'calm');
  const HECTIC = L('hektisch', 'hectic');
  const MARKET = [[0.9, 0.1], [0.5, 0.5]];
  const MARKET_PI = [5 / 6, 1 / 6];
  const MKT = [0, 1, 2, 3, 4].map((n) => iterate([0, 1], MARKET, n));
  const MARKET_SQ = mulMat(MARKET, MARKET);
  const MARKET_TABLE = matTable(MARKET, [CALM, HECTIC]);
  // The market model restated in one line on cards that need it.
  const MARKET_GIVEN = L(T`Markt mit den Zuständen ruhig, hektisch (in dieser Reihenfolge) und \(P = ${matTex(MARKET)}\)`,
    T`Market with the states calm, hectic (in this order) and \(P = ${matTex(MARKET)}\)`);
  const MARKET_SHOW = T`\[P = ${matTex(MARKET)}\]` + L('<p class="small muted">Zeilen und Spalten in der Reihenfolge ruhig, hektisch.</p>', '<p class="small muted">Rows and columns in the order calm, hectic.</p>');
  const AB = [[0.8, 0.2], [0.4, 0.6]];
  const AB2 = iterate([1, 0], AB, 2);
  const SPREAD = [[0.7, 0.3], [0.2, 0.8]];
  const SPREAD_HALF = [0, 1, 2].map((n) => iterate([0.5, 0.5], SPREAD, n));

  SL.registerCardLesson({
    id: 'wz8-potenzen',
    area: AREA,
    level: 8,
    order: 1,
    title: L('Matrixpotenzen', 'Matrix powers'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Markt ist in jeder Minute entweder <strong>ruhig</strong> oder <strong>hektisch</strong>. Die Tabelle zeigt, wie es in der nächsten Minute weitergeht – zum Beispiel folgt auf eine ruhige Minute mit 0,9 wieder eine ruhige.</p>',
          '<p>Each minute a market is either <strong>calm</strong> or <strong>hectic</strong>. The table shows what happens in the next minute – for example, a calm minute is followed by another calm one with probability 0.9.</p>') +
          MARKET_TABLE +
          L('<p>Gerade ist es hektisch. Was ist für die Minute in einer Stunde wahrscheinlicher?</p>', '<p>Right now it is hectic. What is more likely for the minute one hour from now?</p>'),
        options: [
          { value: 'calm', label: L('Ruhig', 'Calm'), why: L('Das vermuten die meisten. Wie viel wahrscheinlicher, rechnen wir aus.', 'Most people suspect this. We’ll work out how much more likely.') },
          { value: 'hectic', label: L('Hektisch – es ist ja gerade hektisch', 'Hectic – it is hectic right now'), why: L('Eine hektische Phase endet aber in jeder Minute mit 0,5 – und eine Stunde ist lang.', 'But a hectic phase ends with probability 0.5 every minute – and an hour is a long time.') },
          { value: 'even', label: '50 : 50', why: L('50 : 50 gilt nur für die nächste Minute. Danach kommen die ruhigen Minuten ins Spiel, und die bleiben meist ruhig.', '50 : 50 holds only for the next minute. After that the calm minutes come into play, and they mostly stay calm.') },
          { value: 'unknown', label: L('Das kann man nicht sagen', 'There is no way to tell'), why: L('Doch – Schritt für Schritt lässt es sich ausrechnen.', 'There is – step by step it can be worked out.') }
        ],
        explain: L('Wir gehen Minute für Minute vor.', 'We’ll go minute by minute.')
      },
      {
        type: 'number',
        body: L('<p>Gerade ist es hektisch. Wie wahrscheinlich ist die <strong>nächste</strong> Minute ruhig?</p>', '<p>Right now it is hectic. How likely is the <strong>next</strong> minute to be calm?</p>') + MARKET_TABLE,
        answer: MKT[1][0],
        hint: L('Lies die Zeile „hektisch“.', 'Read the “hectic” row.'),
        mistakes: [{ value: MARKET[0][0], message: L('0,9 gilt nach einer ruhigen Minute. Gerade ist es aber hektisch.', '0.9 applies after a calm minute. But right now it is hectic.') }],
        explain: L(T`<p>Die Zeile „hektisch“ sagt: 0,5 ruhig, 0,5 hektisch. Als Zeilenvektor wie in Level 7: Jetzt ist \(p_0 = ${vecTex([0, 1])}\) (sicher hektisch), nach einer Minute</p>\[p_1 = p_0 P = ${vecTex(MKT[1])} \quad \text{mit} \quad P = ${matTex(MARKET)}.\]`,
          T`<p>The “hectic” row says: 0.5 calm, 0.5 hectic. As a row vector as in level 7: right now \(p_0 = ${vecTex([0, 1])}\) (certainly hectic), after one minute</p>\[p_1 = p_0 P = ${vecTex(MKT[1])} \quad \text{with} \quad P = ${matTex(MARKET)}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Nach einer Minute ist \(p_1 = ${vecTex(MKT[1])}\). Wie wahrscheinlich ist Minute 2 ruhig?</p>`, T`<p>After one minute \(p_1 = ${vecTex(MKT[1])}\). How likely is minute 2 to be calm?</p>`) + MARKET_SHOW,
        answer: MKT[2][0],
        hint: L('Zwei Wege führen zu „ruhig“: Minute 1 war ruhig, oder Minute 1 war hektisch.', 'Two paths lead to “calm”: minute 1 was calm, or minute 1 was hectic.'),
        mistakes: [
          { value: MKT[1][0] * MARKET[0][0], message: L('Das ist nur der Weg über „ruhig“. Der Weg über „hektisch“ fehlt noch.', 'That is only the path via “calm”. The path via “hectic” is still missing.') },
          { value: MKT[1][1] * MARKET[1][0], message: L('Das ist nur der Weg über „hektisch“. Der Weg über „ruhig“ fehlt noch.', 'That is only the path via “hectic”. The path via “calm” is still missing.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist der Weg „Minute 1 ruhig, Minute 2 ruhig“?</p>', '<p>How likely is the path “minute 1 calm, minute 2 calm”?</p>'),
          options: [
            { value: 'a', label: T`\(${tex(0.5)} \cdot ${tex(0.9)} = ${tex(0.45)}\)` },
            { value: 'b', label: num(0.9), why: L('0,9 gilt erst, wenn Minute 1 sicher ruhig war. Sie ist es aber nur mit 0,5.', '0.9 applies only once minute 1 is certainly calm. But it is calm only with probability 0.5.') },
            { value: 'c', label: num(0.5), why: L('0,5 ist die Chance auf eine ruhige Minute 1. Danach muss sie noch ruhig bleiben.', '0.5 is the chance of a calm minute 1. After that it still has to stay calm.') }
          ],
          answer: 'a',
          explain: L('Erst mit 0,5 ruhig werden, dann mit 0,9 ruhig bleiben. Der Weg über „hektisch“ kommt noch dazu.', 'First turn calm with 0.5, then stay calm with 0.9. The path via “hectic” comes on top.')
        },
        explain: L(T`<p>\(${tex(0.5)} \cdot ${tex(0.9)} + ${tex(0.5)} \cdot ${tex(0.5)} = ${tex(0.45)} + ${tex(0.25)} = ${tex(MKT[2][0])}\). Das ist der erste Eintrag von \(p_1 P\): \(p_2 = p_1 P = ${vecTex(MKT[2])}\).</p>`,
          T`<p>\(${tex(0.5)} \cdot ${tex(0.9)} + ${tex(0.5)} \cdot ${tex(0.5)} = ${tex(0.45)} + ${tex(0.25)} = ${tex(MKT[2][0])}\). That is the first entry of \(p_1 P\): \(p_2 = p_1 P = ${vecTex(MKT[2])}\).</p>`)
      },
      {
        type: 'choice',
        body: T`<p>${L('Es gilt', 'We have')} \(p_2 = p_1 P\) ${L('und', 'and')} \(p_1 = p_0 P\). ${L('Wie bekommst du', 'How do you get')} \(p_2\) ${L('direkt aus', 'directly from')} \(p_0\)?</p>`,
        options: [
          { value: 'pow', label: T`\(p_2 = p_0 P^2\) ${L('mit', 'with')} \(P^2 = P \cdot P\)` },
          { value: 'double', label: T`\(p_2 = p_0 \cdot 2P\)`, why: L('2P verdoppelt jeden Eintrag; die Zeilen summieren sich dann zu 2 statt zu 1. Zwei Schritte heißt: zweimal mit P multiplizieren.', '2P doubles every entry; the rows then sum to 2 instead of 1. Two steps means multiplying by P twice.') },
          { value: 'square', label: T`\(p_2 = p_0^2\, P\)`, why: L('Die Verteilung wird nicht quadriert – sie wird zweimal mit P multipliziert.', 'The distribution is not squared – it is multiplied by P twice.') }
        ],
        answer: 'pow',
        explain: L(T`<p>\(p_2 = (p_0 P) P = p_0 (P P) = p_0 P^2\). Allgemein gilt nach \(n\) Schritten</p>\[p_n = p_0 P^n.\]<p>Die <strong>Matrixpotenz</strong> \(P^n = P \cdot P \cdots P\) fasst \(n\) Schritte zu einem zusammen.</p>`,
          T`<p>\(p_2 = (p_0 P) P = p_0 (P P) = p_0 P^2\). In general, after \(n\) steps</p>\[p_n = p_0 P^n.\]<p>The <strong>matrix power</strong> \(P^n = P \cdot P \cdots P\) combines \(n\) steps into one.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt ist \(p_2 = ${vecTex(MKT[2])}\). Wie wahrscheinlich ist Minute 3 ruhig?</p>`, T`<p>Now \(p_2 = ${vecTex(MKT[2])}\). How likely is minute 3 to be calm?</p>`) + MARKET_SHOW,
        answer: MKT[3][0],
        hint: L('Wie eben: erste Spalte von P, mit p₂ gewichtet.', 'As before: the first column of P, weighted by p₂.'),
        mistakes: [
          { value: MKT[2][0] * MARKET[0][0], message: L('Das ist nur der Weg über „ruhig“. Dazu kommt 0,3 · 0,5 über „hektisch“.', 'That is only the path via “calm”. Add 0.3 · 0.5 via “hectic”.') },
          { value: MKT[2][0], message: L('Das ist der Wert von Minute 2. Ein weiterer Schritt verändert ihn noch.', 'That is the value for minute 2. Another step still changes it.') }
        ],
        explain: L(T`<p>\(${tex(MKT[2][0])} \cdot ${tex(0.9)} + ${tex(MKT[2][1])} \cdot ${tex(0.5)} = ${tex(MKT[2][0] * 0.9)} + ${tex(MKT[2][1] * 0.5)} = ${tex(MKT[3][0])}\). Die Anteile „ruhig“ bisher: ${seqText(MKT.slice(0, 4).map((p) => p[0]), 3)} – sie steigen, aber jedes Mal weniger.</p>`,
          T`<p>\(${tex(MKT[2][0])} \cdot ${tex(0.9)} + ${tex(MKT[2][1])} \cdot ${tex(0.5)} = ${tex(MKT[2][0] * 0.9)} + ${tex(MKT[2][1] * 0.5)} = ${tex(MKT[3][0])}\). The “calm” shares so far: ${seqText(MKT.slice(0, 4).map((p) => p[0]), 3)} – they rise, but by less each time.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Ab jetzt rechnet der Computer: Jeder Klick multipliziert die aktuelle Verteilung mit P. Mach mindestens 8 Schritte und beobachte beide Anteile.</p>',
          '<p>From here on the computer does the arithmetic: each click multiplies the current distribution by P. Take at least 8 steps and watch both shares.</p>'),
        widget: (el, api) => iterateWidget(el, api, { P: MARKET, labels: [CALM, HECTIC], starts: [{ label: HECTIC, p: [0, 1] }], target: 8, sim: true }),
        explain: L('Am Anfang ändern sich die Anteile stark, dann immer weniger – bis man kaum noch einen Unterschied sieht.', 'At first the shares change a lot, then less and less – until you can hardly see any difference.')
      },
      {
        type: 'choice',
        given: givenTable(
          L(T`Der Markt startet hektisch; berechnete Anteile ruhiger Märkte nach \(n\) Minuten, gerundet:`,
            T`The market starts hectic; computed shares of calm markets after \(n\) minutes, rounded:`),
          [T`\(n\)`, L('Anteil ruhig', 'Calm share')],
          [0, 1, 2, 4, 8, 12].map((n) => [String(n), num(iterate([0, 1], MARKET, n)[0], 4)])),
        body: L('<p>Bei welchem Wert pendelt sich der Anteil „ruhig“ ein?</p>', '<p>At which value does the “calm” share settle?</p>'),
        options: [
          { value: 'pi', label: L('Bei etwa 0,83', 'At about 0.83') },
          { value: 'stay', label: L('Bei 0,9', 'At 0.9'), why: L('0,9 ist die Chance, dass eine ruhige Minute ruhig bleibt. Weil zwischendurch hektische Minuten kommen, landet der Anteil darunter.', '0.9 is the chance that a calm minute stays calm. Because hectic minutes keep cropping up, the share ends up below that.') },
          { value: 'one', label: L('Bei 1 – irgendwann ist es immer ruhig', 'At 1 – eventually it is always calm'), why: L('Auch aus „ruhig“ wird mit 0,1 pro Minute wieder „hektisch“. Hektische Minuten verschwinden nie ganz.', 'Even “calm” turns “hectic” with probability 0.1 each minute. Hectic minutes never disappear completely.') },
          { value: 'never', label: L('Er pendelt sich nicht ein', 'It does not settle'), why: L('Schau in die Tabelle im Widget: Ab etwa Schritt 6 ändert sich nur noch die dritte Nachkommastelle.', 'Look at the table in the widget: from about step 6 on, only the third decimal still changes.') }
        ],
        answer: 'pi',
        explain: L(T`<p>Der Anteil nähert sich \(\tfrac56 \approx ${tex(MARKET_PI[0], 3)}\): Auf lange Sicht ist der Markt in etwa 5 von 6 Minuten ruhig – obwohl es gerade hektisch ist.</p>`,
          T`<p>The share approaches \(\tfrac56 \approx ${tex(MARKET_PI[0], 3)}\): in the long run the market is calm in about 5 out of 6 minutes – even though it is hectic right now.</p>`)
      },
      {
        type: 'choice',
        given: MARKET_GIVEN + L(`; beim Start „hektisch“ pendelte sich der Anteil „ruhig“ bei etwa ${num(MARKET_PI[0], 2)} ein.`,
          `; with the start “hectic” the “calm” share settled at about ${num(MARKET_PI[0], 2)}.`),
        body: L('<p>Und wenn es gerade <strong>ruhig</strong> ist? Das Widget startet diesmal mit „ruhig“. Rechne ein paar Schritte: Wo landet der Anteil „ruhig“?</p>',
          '<p>And if it is <strong>calm</strong> right now? This time the widget starts with “calm”. Take a few steps: where does the “calm” share end up?</p>'),
        widget: (el, api) => iterateWidget(el, api, { P: MARKET, labels: [CALM, HECTIC], starts: [{ label: CALM, p: [1, 0] }, { label: HECTIC, p: [0, 1] }] }),
        options: [
          { value: 'same', label: L('Wieder bei etwa 0,83', 'Again at about 0.83') },
          { value: 'higher', label: L('Höher, weil es schon ruhig anfängt', 'Higher, because it starts out calm'), why: L('Am Anfang liegt der Anteil höher (1; 0,9; 0,86; …) – aber er sinkt auf denselben Wert.', 'At first the share is higher (1, 0.9, 0.86, …) – but it sinks to the same value.') },
          { value: 'one', label: L('Er bleibt bei 1', 'It stays at 1'), why: L('Schon nach einem Schritt ist er 0,9: Auch ein ruhiger Markt wird mal hektisch.', 'After one step it is already 0.9: a calm market turns hectic now and then too.') }
        ],
        answer: 'same',
        explain: L('<p>Wieder ≈ 0,833. Nach genügend vielen Schritten <strong>vergisst</strong> die Kette ihren Start: Die Verteilung hängt dann kaum noch davon ab, wo sie begonnen hat.</p>',
          '<p>Again ≈ 0.833. After enough steps the chain <strong>forgets</strong> its start: the distribution then hardly depends on where it began.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Die Matrix \(P^2\) fasst zwei Minuten zusammen. Ihr Eintrag in Zeile „ruhig“, Spalte „ruhig“ ist die Wahrscheinlichkeit, von „ruhig“ aus nach zwei Minuten wieder bei „ruhig“ zu sein. Wie groß ist er?</p>`,
          T`<p>The matrix \(P^2\) combines two minutes. Its entry in row “calm”, column “calm” is the probability of being back at “calm” two minutes after “calm”. How large is it?</p>`) + MARKET_SHOW,
        answer: MARKET_SQ[0][0],
        hint: L('Zeile „ruhig“ mal Spalte „ruhig“, wie beim Matrixprodukt.', 'Row “calm” times column “calm”, as in a matrix product.'),
        mistakes: [
          { value: MARKET[0][0] * MARKET[0][0], message: L('Das ist nur der Weg ruhig → ruhig → ruhig. Es fehlt ruhig → hektisch → ruhig.', 'That is only the path calm → calm → calm. The path calm → hectic → calm is missing.') },
          { value: MARKET[0][0], message: L('Das ist ein Schritt. Gefragt sind zwei.', 'That is one step. The question asks for two.') }
        ],
        scaffold: {
          body: L('<p>Welche Wege führen in zwei Minuten von „ruhig“ zu „ruhig“?</p>', '<p>Which paths lead from “calm” to “calm” in two minutes?</p>'),
          options: [
            { value: 'both', label: L('ruhig → ruhig → ruhig und ruhig → hektisch → ruhig', 'calm → calm → calm and calm → hectic → calm') },
            { value: 'one', label: L('nur ruhig → ruhig → ruhig', 'only calm → calm → calm'), why: L('Auch ein Umweg über „hektisch“ kann wieder bei „ruhig“ enden.', 'A detour via “hectic” can also end at “calm” again.') }
          ],
          answer: 'both',
          explain: L('Zwei Wege: 0,9 · 0,9 und 0,1 · 0,5.', 'Two paths: 0.9 · 0.9 and 0.1 · 0.5.')
        },
        explain: L(T`<p>\(${tex(0.9)} \cdot ${tex(0.9)} + ${tex(0.1)} \cdot ${tex(0.5)} = ${tex(0.81)} + ${tex(0.05)} = ${tex(MARKET_SQ[0][0])}\): Zeile mal Spalte wie beim Matrixprodukt aus Level 7. Ganz ausgerechnet:</p>\[P^2 = ${matTex(MARKET_SQ)}.\]<p>Die zweite Zeile \(${vecTex(MARKET_SQ[1])}\) kennst du schon: Das war \(p_2\) beim Start „hektisch“.</p>`,
          T`<p>\(${tex(0.9)} \cdot ${tex(0.9)} + ${tex(0.1)} \cdot ${tex(0.5)} = ${tex(0.81)} + ${tex(0.05)} = ${tex(MARKET_SQ[0][0])}\): row times column, as in the matrix product from level 7. Worked out in full:</p>\[P^2 = ${matTex(MARKET_SQ)}.\]<p>You already know the second row \(${vecTex(MARKET_SQ[1])}\): it was \(p_2\) for the start “hectic”.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit dem Regler siehst du \(P^n\) für \(n = 1\) bis \(10\). Zeile „ruhig“ ist die Verteilung nach \(n\) Minuten beim Start „ruhig“, Zeile „hektisch“ die beim Start „hektisch“. Was fällt dir bei großem \(n\) auf?</p>`,
          T`<p>The slider shows \(P^n\) for \(n = 1\) to \(10\). Row “calm” is the distribution after \(n\) minutes for the start “calm”, row “hectic” the one for the start “hectic”. What do you notice for large \(n\)?</p>`),
        widget: (el) => powerWidget(el, MARKET, [CALM, HECTIC]),
        options: [
          { value: 'equal', label: L('Die beiden Zeilen werden gleich', 'The two rows become equal') },
          { value: 'shrink', label: L('Alle Einträge werden immer kleiner', 'All entries keep getting smaller'), why: L('Jede Zeile bleibt eine Verteilung mit Summe 1 – die Einträge können nicht alle schrumpfen.', 'Each row remains a distribution summing to 1 – the entries cannot all shrink.') },
          { value: 'swap', label: L('Die Zeilen tauschen bei jedem Schritt die Plätze', 'The rows swap places at every step'), why: L('Schieb den Regler Schritt für Schritt: Die Zeilen nähern sich einander, ohne zu springen.', 'Move the slider one step at a time: the rows approach each other without jumping.') }
        ],
        answer: 'equal',
        explain: L(T`<p>Beide Zeilen nähern sich \(${vecTex(MARKET_PI, 3)}\). Das ist dieselbe Beobachtung wie eben: Nach vielen Schritten ist egal, wo die Kette gestartet ist.</p>`,
          T`<p>Both rows approach \(${vecTex(MARKET_PI, 3)}\). It is the same observation as before: after many steps it does not matter where the chain started.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine neue Kette mit den Zuständen A und B:</p>\[P = ${matTex(AB)}.\]<p>Du startest sicher in A, also \(p_0 = ${vecTex([1, 0])}\). Wie wahrscheinlich bist du nach <strong>zwei</strong> Schritten in A?</p>`,
          T`<p>A new chain with the states A and B:</p>\[P = ${matTex(AB)}.\]<p>You start in A for sure, so \(p_0 = ${vecTex([1, 0])}\). How likely are you to be in A after <strong>two</strong> steps?</p>`),
        answer: AB2[0],
        mistakes: [
          { value: AB[0][0] * AB[0][0], message: L('Das ist nur der Weg A → A → A. Der Umweg über B fehlt.', 'That is only the path A → A → A. The detour via B is missing.') },
          { value: AB[0][0], message: L('Das ist nach einem Schritt.', 'That is after one step.') }
        ],
        explain: L(T`<p>\(p_1 = ${vecTex(AB[0])}\), dann \(${tex(0.8)} \cdot ${tex(0.8)} + ${tex(0.2)} \cdot ${tex(0.4)} = ${tex(0.64)} + ${tex(0.08)} = ${tex(AB2[0])}\) – der Eintrag oben links von \(P^2\).</p>`,
          T`<p>\(p_1 = ${vecTex(AB[0])}\), then \(${tex(0.8)} \cdot ${tex(0.8)} + ${tex(0.2)} \cdot ${tex(0.4)} = ${tex(0.64)} + ${tex(0.08)} = ${tex(AB2[0])}\) – the top-left entry of \(P^2\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Spread einer Aktie ist in jeder Sekunde <strong>eng</strong> oder <strong>weit</strong> (Reihenfolge: eng, weit):</p>\[P = ${matTex(SPREAD)}.\]<p>Gerade ist beides gleich wahrscheinlich: \(p_0 = ${vecTex([0.5, 0.5])}\). Wie wahrscheinlich ist der Spread in zwei Sekunden <strong>weit</strong>?</p>`,
          T`<p>Each second the spread of a share is <strong>narrow</strong> or <strong>wide</strong> (order: narrow, wide):</p>\[P = ${matTex(SPREAD)}.\]<p>Right now both are equally likely: \(p_0 = ${vecTex([0.5, 0.5])}\). How likely is the spread to be <strong>wide</strong> two seconds from now?</p>`),
        answer: SPREAD_HALF[2][1],
        mistakes: [
          { value: SPREAD_HALF[1][1], message: L('Das ist nach einer Sekunde.', 'That is after one second.') },
          { value: SPREAD_HALF[2][0], message: L('Das ist die Wahrscheinlichkeit für „eng“.', 'That is the probability of “narrow”.') }
        ],
        explain: L(T`<p>\(p_1 = ${vecTex(SPREAD_HALF[1])}\), dann zweiter Eintrag: \(${tex(SPREAD_HALF[1][0])} \cdot ${tex(0.3)} + ${tex(SPREAD_HALF[1][1])} \cdot ${tex(0.8)} = ${tex(SPREAD_HALF[2][1])}\). Also \(p_2 = ${vecTex(SPREAD_HALF[2])}\).</p>`,
          T`<p>\(p_1 = ${vecTex(SPREAD_HALF[1])}\), then the second entry: \(${tex(SPREAD_HALF[1][0])} \cdot ${tex(0.3)} + ${tex(SPREAD_HALF[1][1])} \cdot ${tex(0.8)} = ${tex(SPREAD_HALF[2][1])}\). So \(p_2 = ${vecTex(SPREAD_HALF[2])}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: fixed vectors ----------

  const VENUE = [[0.9, 0.1], [0.3, 0.7]];
  const VENUE_PI = [0.75, 0.25];
  const Q6 = [[0.8, 0.2], [0.4, 0.6]];
  const HALF = [0.5, 0.5];
  // The switching rates of the two venues, restated on cards that need them.
  const VENUE_RATES = L('jeden Tag wechseln 10 % der Händler von A nach B und 30 % der Händler von B nach A',
    'every day 10% of the traders at A switch to B and 30% of the traders at B switch to A');

  SL.registerCardLesson({
    id: 'wz8-fixvektoren',
    area: AREA,
    level: 8,
    order: 2,
    title: L('Fixvektoren', 'Fixed vectors'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>1200 Händler handeln an zwei Handelsplätzen, A und B – heute je 600. Jeden Tag wechseln <strong>10 %</strong> der Händler von A nach B und <strong>30 %</strong> der Händler von B nach A.</p><p>Hat A morgen mehr, weniger oder gleich viele Händler?</p>',
          '<p>1200 traders trade on two venues, A and B – 600 on each today. Every day <strong>10%</strong> of the traders at A switch to B and <strong>30%</strong> of the traders at B switch to A.</p><p>Will A have more, fewer or the same number of traders tomorrow?</p>'),
        options: [
          { value: 'more', label: L('Mehr', 'More'), why: L('Gut möglich – zählen wir nach.', 'Quite possible – let’s count.') },
          { value: 'fewer', label: L('Weniger', 'Fewer'), why: L('A verliert zwar Händler, bekommt aber auch welche von B. Zählen wir nach.', 'A does lose traders, but it also gains some from B. Let’s count.') },
          { value: 'same', label: L('Gleich viele – beide sind gleich groß', 'The same – both are the same size'), why: L('Gleich groß sind sie heute. Aber die Wechselquoten sind verschieden … Zählen wir nach.', 'They are the same size today. But the switching rates differ … Let’s count.') }
        ],
        explain: L('Zuerst die Wechsler in jede Richtung.', 'First the switchers in each direction.')
      },
      {
        type: 'number',
        given: L('1200 Händler an den Handelsplätzen A und B, heute je 600; ', '1200 traders on the venues A and B, 600 on each today; ') + VENUE_RATES + '.',
        body: L('<p>Wie viele Händler wechseln morgen von B nach A?</p>', '<p>How many traders switch from B to A tomorrow?</p>'),
        answer: 180,
        tol: { abs: 0.5 },
        percentHint: false,
        hint: L('30 % der 600 Händler bei B.', '30% of the 600 traders at B.'),
        mistakes: [
          { value: 60, message: L('Das sind die Wechsler von A nach B (10 % von 600).', 'Those are the switchers from A to B (10% of 600).') },
          { value: 30, message: L('Gefragt ist die Anzahl: 30 % von 600.', 'The question asks for the number: 30% of 600.') }
        ],
        explain: L('<p>30 % von 600 sind 180. In die andere Richtung wechseln nur 10 % von 600 = 60.</p>', '<p>30% of 600 is 180. In the other direction only 10% of 600 = 60 switch.</p>')
      },
      {
        type: 'number',
        given: L('Heute sind 600 Händler bei A; davon wechseln morgen 10 % nach B. Aus B kommen morgen 180 Händler hinzu.',
          'Today there are 600 traders at A; 10% of them switch to B tomorrow. Tomorrow 180 traders come over from B.'),
        body: L('<p>Wie viele Händler sind morgen bei A?</p>', '<p>How many traders are at A tomorrow?</p>'),
        answer: 720,
        tol: { abs: 0.5 },
        percentHint: false,
        mistakes: [
          { value: 780, message: L('Die 60 Händler, die A verlassen, fehlen noch.', 'You still need to take off the 60 traders who leave A.') },
          { value: 540, message: L('Die 180 Händler, die von B kommen, fehlen noch.', 'You still need to add the 180 traders who arrive from B.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Händler verlassen A morgen?</p>', '<p>How many traders leave A tomorrow?</p>'),
          options: [{ value: 60, label: '60' }, { value: 180, label: '180', why: L('180 kommen bei A an – sie wechseln von B.', '180 arrive at A – they switch from B.') }, { value: 540, label: '540', why: L('540 bleiben bei A. Gefragt sind die, die gehen.', '540 stay at A. The question asks for those who leave.') }],
          answer: 60,
          explain: L('10 % von 600 gehen weg, 180 kommen dazu.', '10% of 600 leave, 180 arrive.')
        },
        explain: L('<p>600 − 60 + 180 = 720. A wächst um 120, B schrumpft auf 480.</p>', '<p>600 − 60 + 180 = 720. A grows by 120, B shrinks to 480.</p>')
      },
      {
        type: 'number',
        given: L('1200 Händler an den Handelsplätzen A und B; ', '1200 traders on the venues A and B; ') + VENUE_RATES + '.',
        body: L('<p>Verschiebe die heutige Aufteilung mit dem Regler. Bei welcher Zahl von Händlern bei A bleibt alles, wie es ist – morgen genauso viele wie heute?</p>',
          '<p>Shift today’s split with the slider. For which number of traders at A does everything stay as it is – as many tomorrow as today?</p>'),
        widget: balanceWidget,
        answer: 900,
        tol: { abs: 0.5 },
        percentHint: false,
        mistakes: [
          { value: 600, message: L('Bei 600 : 600 wächst A noch um 120 – siehe oben.', 'At 600 : 600, A still grows by 120 – see above.') },
          { value: 300, message: L('300 ist dann die Zahl bei B.', '300 is then the number at B.') }
        ],
        scaffold: {
          body: L('<p>Was muss gelten, damit A gleich groß bleibt?</p>', '<p>What must hold for A to stay the same size?</p>'),
          options: [
            { value: 'flows', label: L('Es gehen genauso viele weg, wie dazukommen', 'Exactly as many leave as arrive') },
            { value: 'equal', label: L('A und B sind gleich groß', 'A and B are the same size'), why: L('Bei 600 : 600 wuchs A gerade um 120.', 'At 600 : 600, A just grew by 120.') },
            { value: 'none', label: L('Niemand wechselt mehr', 'Nobody switches any more'), why: L('Die Quoten 10 % und 30 % gelten immer – es wechseln immer Händler.', 'The rates of 10% and 30% always apply – traders always switch.') }
          ],
          answer: 'flows',
          explain: L('Abfluss und Zufluss müssen sich ausgleichen. Schau, wann die beiden Balken gleich hoch sind.', 'Outflow and inflow must balance. Look for when the two bars are equally tall.')
        },
        explain: L(T`<p>Bei 900 gehen 10 % = 90 weg, und 30 % von 300 = 90 kommen dazu. Als Gleichung mit \(x\) Händlern bei A:</p>\[${tex(0.1)}\,x = ${tex(0.3)}\,(1200 - x) \;\Rightarrow\; ${tex(0.4)}\,x = 360 \;\Rightarrow\; x = 900.\]`,
          T`<p>At 900, 10% = 90 leave and 30% of 300 = 90 arrive. As an equation with \(x\) traders at A:</p>\[${tex(0.1)}\,x = ${tex(0.3)}\,(1200 - x) \;\Rightarrow\; ${tex(0.4)}\,x = 360 \;\Rightarrow\; x = 900.\]`)
      },
      {
        type: 'number',
        title: L('Ein Vektor, der bleibt', 'A vector that stays put'),
        body: L(T`<p>Jetzt in Anteilen: 900 von 1200 sind 0,75. Nimm die Verteilung \(\pi = ${vecTex(VENUE_PI)}\) (sprich „pi“) und die Übergangsmatrix</p>\[P = ${matTex(VENUE)}.\]<p>Berechne den ersten Eintrag von \(\pi P\).</p>`,
          T`<p>Now in shares: 900 of 1200 is 0.75. Take the distribution \(\pi = ${vecTex(VENUE_PI)}\) (say “pi”) and the transition matrix</p>\[P = ${matTex(VENUE)}.\]<p>Work out the first entry of \(\pi P\).</p>`),
        answer: mulVec(VENUE_PI, VENUE)[0],
        hint: L('Erster Eintrag: π mal die erste Spalte von P.', 'First entry: π times the first column of P.'),
        mistakes: [
          { value: VENUE_PI[0] * VENUE[0][0] + VENUE_PI[1] * VENUE[0][1], message: L('Du hast mit der ersten Zeile multipliziert. πP braucht die erste Spalte: 0,9 und 0,3.', 'You multiplied by the first row. πP needs the first column: 0.9 and 0.3.') },
          { value: VENUE_PI[0] * VENUE[0][0], message: L('Der zweite Summand 0,25 · 0,3 fehlt.', 'The second term 0.25 · 0.3 is missing.') }
        ],
        explain: L(T`<p>\(${tex(0.75)} \cdot ${tex(0.9)} + ${tex(0.25)} \cdot ${tex(0.3)} = ${tex(0.675)} + ${tex(0.075)} = ${tex(0.75)}\) – unverändert, und der zweite Eintrag ebenso. Es gilt</p>\[\pi P = \pi.\]<p>Ein solcher Vektor heißt <strong>Fixvektor</strong> von \(P\). Ist er eine Verteilung, nennt man ihn auch <strong>stationäre Verteilung</strong>.</p>`,
          T`<p>\(${tex(0.75)} \cdot ${tex(0.9)} + ${tex(0.25)} \cdot ${tex(0.3)} = ${tex(0.675)} + ${tex(0.075)} = ${tex(0.75)}\) – unchanged, and so is the second entry. We have</p>\[\pi P = \pi.\]<p>Such a vector is called a <strong>fixed vector</strong> of \(P\). If it is a distribution, it is also called a <strong>stationary distribution</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Eine neue Matrix:</p>\[P = ${matTex(Q6)}.\]<p>Welcher dieser Vektoren ist ein Fixvektor von \(P\)?</p>`, T`<p>A new matrix:</p>\[P = ${matTex(Q6)}.\]<p>Which of these vectors is a fixed vector of \(P\)?</p>`),
        options: [
          { value: 'half', label: T`\(${vecTex(HALF)}\)`, why: T`\(${vecTex(HALF)} P = ${vecTex(mulVec(HALF, Q6))}\)` + L(' – nicht derselbe Vektor.', ' – not the same vector.') },
          { value: 'row', label: T`\(${vecTex(Q6[0])}\)`, why: L('Das ist die erste Zeile von P – wohin es von Zustand 1 aus geht. ', 'That is the first row of P – where state 1 leads. ') + T`\(${vecTex(Q6[0])} P = ${vecTex(mulVec(Q6[0], Q6))}\).` },
          { value: 'fix', label: T`\(${vecTex([T`\tfrac23`, T`\tfrac13`])}\)` }
        ],
        answer: 'fix',
        scaffold: {
          body: L(T`<p>Berechne den ersten Eintrag von \(${vecTex(HALF)} P\).</p>`, T`<p>Work out the first entry of \(${vecTex(HALF)} P\).</p>`),
          options: [{ value: 'a', label: num(mulVec(HALF, Q6)[0]) }, { value: 'b', label: num(0.5) }, { value: 'c', label: '1' }],
          answer: 'a',
          explain: L('0,5 · 0,8 + 0,5 · 0,4 = 0,6 ≠ 0,5 – dieser Kandidat fällt weg. Prüfe die anderen genauso.', '0.5 · 0.8 + 0.5 · 0.4 = 0.6 ≠ 0.5 – this candidate is out. Check the others the same way.')
        },
        explain: L(T`<p>\(\tfrac23 \cdot ${tex(0.8)} + \tfrac13 \cdot ${tex(0.4)} = \tfrac{${tex(1.6)}}{3} + \tfrac{${tex(0.4)}}{3} = \tfrac23\) und \(\tfrac23 \cdot ${tex(0.2)} + \tfrac13 \cdot ${tex(0.6)} = \tfrac{${tex(0.4)}}{3} + \tfrac{${tex(0.6)}}{3} = \tfrac13\). Unverändert – ein Fixvektor.</p>`,
          T`<p>\(\tfrac23 \cdot ${tex(0.8)} + \tfrac13 \cdot ${tex(0.4)} = \tfrac{${tex(1.6)}}{3} + \tfrac{${tex(0.4)}}{3} = \tfrac23\) and \(\tfrac23 \cdot ${tex(0.2)} + \tfrac13 \cdot ${tex(0.6)} = \tfrac{${tex(0.4)}}{3} + \tfrac{${tex(0.6)}}{3} = \tfrac13\). Unchanged – a fixed vector.</p>`)
      },
      {
        type: 'choice',
        given: L('Vektoren (Händler bei A; Händler bei B); ', 'Vectors (traders at A, traders at B); ') + VENUE_RATES + '.',
        body: L(T`<p>Auch die Anzahlen \(${vecTex([900, 300])}\) bleiben gleich: 90 wechseln in jede Richtung. Was ist mit \(${vecTex([1800, 600])}\) – doppelt so viele Händler, gleiche Wechselquoten?</p>`,
          T`<p>The counts \(${vecTex([900, 300])}\) stay the same too: 90 switch in each direction. What about \(${vecTex([1800, 600])}\) – twice as many traders, same switching rates?</p>`),
        options: [
          { value: 'stays', label: L('Bleibt ebenfalls gleich', 'Also stays the same') },
          { value: 'changes', label: L('Ändert sich', 'Changes'), why: L('Doppelt so viele Händler heißt doppelt so viele Wechsler: 180 in jede Richtung – die gleichen sich wieder aus.', 'Twice as many traders means twice as many switchers: 180 in each direction – they balance again.') }
        ],
        answer: 'stays',
        explain: L(T`<p>Jedes Vielfache eines Fixvektors ist wieder einer. Erst die Bedingung „Einträge summieren sich zu 1“ legt die Verteilung fest: \(${vecTex([900, 300])}\) geteilt durch 1200 ergibt \(\pi = ${vecTex(VENUE_PI)}\).</p>`,
          T`<p>Every multiple of a fixed vector is one too. Only the condition “the entries sum to 1” pins down the distribution: \(${vecTex([900, 300])}\) divided by 1200 gives \(\pi = ${vecTex(VENUE_PI)}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Händler wechseln täglich zwischen A und B nach \(P = ${matTex(VENUE)}\) (Reihenfolge A, B): 10 % von A nach B, 30 % von B nach A.`,
          T`Traders switch daily between A and B according to \(P = ${matTex(VENUE)}\) (order A, B): 10% from A to B, 30% from B to A.`),
        body: L('<p>Was passiert, wenn du bei einer anderen Verteilung startest und immer wieder mit P multiplizierst? Probiere beide Starts aus.</p>', '<p>What happens if you start from a different distribution and keep multiplying by P? Try both starts.</p>'),
        widget: (el, api) => iterateWidget(el, api, { P: VENUE, labels: ['A', 'B'], starts: [{ label: L('je 0,5', '0.5 each'), p: HALF }, { label: L('alle bei B', 'all at B'), p: [0, 1] }], pi: VENUE_PI }),
        options: [
          { value: 'pi', label: T`\(p_n\) ${L('nähert sich', 'approaches')} \(\pi = ${vecTex(VENUE_PI)}\)` },
          { value: 'stay', label: L('Sie bleibt, wo sie gestartet ist', 'It stays where it started'), why: L(T`Schon der erste Schritt ändert sie: \(${vecTex(HALF)} P = ${vecTex(mulVec(HALF, VENUE))}\).`, T`The very first step changes it: \(${vecTex(HALF)} P = ${vecTex(mulVec(HALF, VENUE))}\).`) },
          { value: 'swing', label: L('Sie pendelt zwischen A und B hin und her', 'It swings back and forth between A and B'), why: L('Der Anteil von A steigt Schritt für Schritt, ohne zurückzuspringen.', 'The share of A rises step by step without jumping back.') }
        ],
        answer: 'pi',
        explain: L(T`<p>Von beiden Starts aus landet \(p_n\) bei \(\pi\). Kein Zufall: Wenn sich \(p_n\) auf einen Vektor einpendelt, muss dieser \(\pi P = \pi\) erfüllen – sonst würde ihn der nächste Schritt wieder verändern.</p>`,
          T`<p>From both starts \(p_n\) ends up at \(\pi\). No coincidence: if \(p_n\) settles on a vector, that vector must satisfy \(\pi P = \pi\) – otherwise the next step would change it again.</p>`)
      },
      {
        type: 'choice',
        given: L('Handelsplätze A und B; ', 'Venues A and B; ') + VENUE_RATES + '.',
        body: L('<p>Im Gleichgewicht sind 900 Händler bei A und 300 bei B. Wechseln dann überhaupt noch Händler?</p>', '<p>In equilibrium there are 900 traders at A and 300 at B. Do any traders still switch then?</p>'),
        options: [
          { value: 'yes', label: L('Ja – jeden Tag 90 in jede Richtung', 'Yes – 90 in each direction every day') },
          { value: 'no', label: L('Nein – im Gleichgewicht steht alles still', 'No – in equilibrium everything stands still'), why: L('Die Quoten gelten weiter: 10 % von 900 und 30 % von 300 wechseln. Nur die Anzahlen bleiben gleich.', 'The rates still apply: 10% of 900 and 30% of 300 switch. Only the counts stay the same.') },
          { value: 'few', label: L('Nur noch wenige, weil sich alle verteilt haben', 'Only a few, because everyone has settled'), why: L('Die Zahl der Wechsler hängt nur von den Quoten und den Anzahlen ab: 90 + 90 Händler, jeden Tag.', 'The number of switchers depends only on the rates and the counts: 90 + 90 traders, every day.') }
        ],
        answer: 'yes',
        explain: L('<p>Ein Fixvektor heißt nicht, dass nichts passiert: Die Ströme gleichen sich aus. Ähnlich bei einem Market Maker mit stabilem Inventar – er handelt ständig, aber Käufe und Verkäufe heben sich im Mittel auf.</p>',
          '<p>A fixed vector does not mean that nothing happens: the flows balance. It is similar for a market maker with a stable inventory – they trade all the time, but buys and sells cancel out on average.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Fahrradverleih hat zwei Stationen X und Y mit zusammen 1000 Rädern. Jeden Tag landen 20 % der Räder von X bei Y und 30 % der Räder von Y bei X. Wie viele Räder stehen im Gleichgewicht bei X?</p>',
          '<p>A bike-rental scheme has two stations X and Y with 1000 bikes in total. Every day 20% of the bikes at X end up at Y and 30% of the bikes at Y end up at X. How many bikes are at X in equilibrium?</p>'),
        answer: 600,
        tol: { abs: 0.5 },
        percentHint: false,
        mistakes: [
          { value: 400, message: L('Das ist die Zahl bei Y.', 'That is the number at Y.') },
          { value: 500, message: L('Gleich viele gäbe es nur bei gleichen Quoten.', 'Equal numbers would need equal rates.') }
        ],
        explain: L(T`<p>\(${tex(0.2)}\,x = ${tex(0.3)}\,(1000 - x) \Rightarrow ${tex(0.5)}\,x = 300 \Rightarrow x = 600\). Probe: 120 Räder wechseln in jede Richtung.</p>`,
          T`<p>\(${tex(0.2)}\,x = ${tex(0.3)}\,(1000 - x) \Rightarrow ${tex(0.5)}\,x = 300 \Rightarrow x = 600\). Check: 120 bikes move in each direction.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Kette mit zwei Zuständen hat den Fixvektor \(\pi = ${vecTex([0.6, 0.4])}\). Von Zustand 1 geht es mit Wahrscheinlichkeit \(${tex(0.2)}\) nach Zustand 2. Mit welcher Wahrscheinlichkeit geht es von Zustand 2 nach Zustand 1?</p>`,
          T`<p>A two-state chain has the fixed vector \(\pi = ${vecTex([0.6, 0.4])}\). From state 1 it moves to state 2 with probability \(${tex(0.2)}\). With which probability does it move from state 2 to state 1?</p>`),
        answer: (0.6 * 0.2) / 0.4,
        mistakes: [
          { value: 0.2, message: L('Gleich große Übergänge in beide Richtungen ergäben π = (0,5; 0,5).', 'Equal transitions in both directions would give π = (0.5, 0.5).') },
          { value: 0.12, message: L('0,12 ist der Strom von 1 nach 2. Teile ihn noch durch π₂ = 0,4.', '0.12 is the flow from 1 to 2. Now divide it by π₂ = 0.4.') },
          { value: (0.4 * 0.2) / 0.6, message: L('Die Anteile sind vertauscht: Der Strom von 1 nach 2 ist 0,6 · 0,2.', 'The shares are swapped: the flow from 1 to 2 is 0.6 · 0.2.') }
        ],
        explain: L(T`<p>Im Gleichgewicht sind die Ströme gleich: \(${tex(0.6)} \cdot ${tex(0.2)} = ${tex(0.12)} = ${tex(0.4)} \cdot x\), also \(x = ${tex(0.3)}\). Probe mit \(P = ${matTex([[0.8, 0.2], [0.3, 0.7]])}\): \(${tex(0.6)} \cdot ${tex(0.8)} + ${tex(0.4)} \cdot ${tex(0.3)} = ${tex(0.6)}\).</p>`,
          T`<p>In equilibrium the flows are equal: \(${tex(0.6)} \cdot ${tex(0.2)} = ${tex(0.12)} = ${tex(0.4)} \cdot x\), so \(x = ${tex(0.3)}\). Check with \(P = ${matTex([[0.8, 0.2], [0.3, 0.7]])}\): \(${tex(0.6)} \cdot ${tex(0.8)} + ${tex(0.4)} \cdot ${tex(0.3)} = ${tex(0.6)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: eigenvalues, intuitively ----------

  const GAPS = MKT.map((p) => MARKET_PI[0] - p[0]);
  const DIAG = [[2, 0], [0, 3]];
  const VENUE_L2 = VENUE[0][0] - VENUE[1][0];
  const MARKET_L2 = MARKET[0][0] - MARKET[1][0];
  const SPREAD_PI = [0.4, 0.6];
  const SPREAD_L2 = SPREAD[0][0] + SPREAD[1][1] - 1;
  const SP2 = iterate([1, 0], SPREAD, 2);
  const ONES = T`\begin{pmatrix} 1 \\ 1 \end{pmatrix}`;

  SL.registerCardLesson({
    id: 'wz8-eigenwerte',
    area: AREA,
    level: 8,
    order: 3,
    title: L('Eigenwerte anschaulich', 'Eigenvalues, intuitively'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zurück zum Markt aus Lektion 1 (Start: hektisch). Der Anteil „ruhig“ war</p><p>' + seqText(MKT.map((p) => p[0]), 3) + '; …</p><p>und nähert sich 5/6 ≈ 0,833. Sein <strong>Abstand</strong> zu 0,833 ist also</p><p>' + seqText(GAPS, 3) + '; …</p><p>Wie schrumpft dieser Abstand?</p>',
          '<p>Back to the market from lesson 1 (start: hectic). The “calm” share was</p><p>' + seqText(MKT.map((p) => p[0]), 3) + ', …</p><p>and approaches 5/6 ≈ 0.833. So its <strong>gap</strong> to 0.833 is</p><p>' + seqText(GAPS, 3) + ', …</p><p>How does this gap shrink?</p>'),
        options: [
          { value: 'amount', label: L('Jeden Schritt um denselben Betrag', 'By the same amount every step'), why: L('Erst schrumpft er um 0,5, dann nur noch um 0,2 – der Betrag ändert sich.', 'First it shrinks by 0.5, then only by 0.2 – the amount changes.') },
          { value: 'factor', label: L('Jeden Schritt um denselben Faktor', 'By the same factor every step'), why: L('Gute Spur – prüfen wir es nach.', 'Good lead – let’s check it.') },
          { value: 'none', label: L('Ohne erkennbares Muster', 'With no recognisable pattern'), why: L('Teile je zwei aufeinanderfolgende Abstände durcheinander – da steckt ein Muster.', 'Divide consecutive gaps by each other – there is a pattern.') }
        ],
        explain: L('Rechnen wir nach.', 'Let’s check.')
      },
      {
        type: 'number',
        body: L(T`<p>Teile zwei aufeinanderfolgende Abstände durcheinander, zum Beispiel \(${tex(GAPS[1], 3)} : ${tex(GAPS[0], 3)}\) oder \(${tex(GAPS[2], 3)} : ${tex(GAPS[1], 3)}\). Welcher Faktor kommt heraus?</p>`,
          T`<p>Divide two consecutive gaps, for example \(${tex(GAPS[1], 3)} \div ${tex(GAPS[0], 3)}\) or \(${tex(GAPS[2], 3)} \div ${tex(GAPS[1], 3)}\). Which factor comes out?</p>`),
        answer: GAPS[1] / GAPS[0],
        percentHint: false,
        hint: L('Zum Beispiel 0,333 geteilt durch 0,833.', 'For example 0.333 divided by 0.833.'),
        mistakes: [
          { value: GAPS[0] - GAPS[1], message: L('Das ist die Differenz 0,833 − 0,333, nicht der Quotient.', 'That is the difference 0.833 − 0.333, not the quotient.') },
          { value: GAPS[0] / GAPS[1], message: L('Umgekehrt geteilt: Der Abstand wird kleiner, der Faktor liegt also unter 1.', 'Divided the other way round: the gap gets smaller, so the factor is below 1.') }
        ],
        explain: L(T`<p>Jedes Mal \(${tex(MARKET_L2)}\): Jeder Schritt multipliziert den Abstand mit \(${tex(MARKET_L2)}\). Woher diese Zahl kommt, klärt diese Lektion.</p>`,
          T`<p>Every time \(${tex(MARKET_L2)}\): each step multiplies the gap by \(${tex(MARKET_L2)}\). Where this number comes from is what this lesson is about.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Erst ein einfacheres Beispiel. Für</p>\[D = ${matTex(DIAG)}\]<p>berechne \(${vecTex([1, 0])} D\).</p>`, T`<p>First a simpler example. For</p>\[D = ${matTex(DIAG)}\]<p>work out \(${vecTex([1, 0])} D\).</p>`),
        options: [
          { value: 'a', label: T`\(${vecTex(mulVec([1, 0], DIAG))}\)` },
          { value: 'b', label: T`\(${vecTex([2, 3])}\)`, why: L(T`Das wäre \(${vecTex([1, 1])} D\).`, T`That would be \(${vecTex([1, 1])} D\).`) },
          { value: 'c', label: T`\(${vecTex([0, 3])}\)`, why: L(T`Erster Eintrag: \(1 \cdot 2 + 0 \cdot 0 = 2\).`, T`First entry: \(1 \cdot 2 + 0 \cdot 0 = 2\).`) }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>\(${vecTex([1, 0])} D = ${vecTex([2, 0])} = 2 \cdot ${vecTex([1, 0])}\): Der Vektor behält seine Richtung und wird nur <strong>gestreckt</strong>, mit dem Faktor 2.</p>`,
          T`<p>\(${vecTex([1, 0])} D = ${vecTex([2, 0])} = 2 \cdot ${vecTex([1, 0])}\): the vector keeps its direction and is only <strong>scaled</strong>, by a factor of 2.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Dagegen ist \(${vecTex([1, 1])} D = ${vecTex(mulVec([1, 1], DIAG))}\). Wird \(${vecTex([1, 1])}\) auch nur gestreckt?</p>`, T`<p>On the other hand \(${vecTex([1, 1])} D = ${vecTex(mulVec([1, 1], DIAG))}\). Is \(${vecTex([1, 1])}\) only scaled as well?</p>`),
        options: [
          { value: 'no', label: L(T`Nein – \(${vecTex([2, 3])}\) ist kein Vielfaches von \(${vecTex([1, 1])}\)`, T`No – \(${vecTex([2, 3])}\) is not a multiple of \(${vecTex([1, 1])}\)`) },
          { value: 'avg', label: L('Ja, mit dem Faktor 2,5', 'Yes, by a factor of 2.5'), why: L(T`Ein Vielfaches von \(${vecTex([1, 1])}\) hat zwei gleiche Einträge – \(${vecTex([2, 3])}\) nicht.`, T`A multiple of \(${vecTex([1, 1])}\) has two equal entries – \(${vecTex([2, 3])}\) does not.`) },
          { value: 'two', label: L('Ja, mit den Faktoren 2 und 3', 'Yes, by the factors 2 and 3'), why: L('„Nur gestreckt“ heißt: ein einziger Faktor für den ganzen Vektor. Zwei verschiedene Faktoren drehen ihn.', '“Only scaled” means a single factor for the whole vector. Two different factors turn it.') }
        ],
        answer: 'no',
        explain: L(T`<p>Ein Vektor \(v \neq 0\), der nur gestreckt wird,</p>\[v M = \lambda\, v,\]<p>heißt <strong>Eigenvektor</strong> von \(M\), der Faktor \(\lambda\) (lambda) sein <strong>Eigenwert</strong>. Bei \(D\): \(${vecTex([1, 0])}\) mit Eigenwert 2 und \(${vecTex([0, 1])}\) mit Eigenwert 3. Hier ist \(\lambda\) ein Streckfaktor, keine Rate.</p>`,
          T`<p>A vector \(v \neq 0\) that is only scaled,</p>\[v M = \lambda\, v,\]<p>is called an <strong>eigenvector</strong> of \(M\), and the factor \(\lambda\) (lambda) its <strong>eigenvalue</strong>. For \(D\): \(${vecTex([1, 0])}\) with eigenvalue 2 and \(${vecTex([0, 1])}\) with eigenvalue 3. Here \(\lambda\) is a scaling factor, not a rate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Bei \(M = ${matTex(MDIR)}\) ist es weniger offensichtlich. Dreh den blauen Vektor \(v\) mit dem Regler; orange ist \(vM\). In welchen Richtungen zeigt \(vM\) genau wie \(v\)?</p>`,
          T`<p>For \(M = ${matTex(MDIR)}\) it is less obvious. Turn the blue vector \(v\) with the slider; orange is \(vM\). In which directions does \(vM\) point exactly like \(v\)?</p>`),
        widget: directionWidget,
        options: [
          { value: 'diag', label: L(T`Entlang \(${vecTex([1, 1])}\) und entlang \(${vecTex([-1, 1])}\)`, T`Along \(${vecTex([1, 1])}\) and along \(${vecTex([-1, 1])}\)`) },
          { value: 'axes', label: L(T`Entlang der Achsen \(${vecTex([1, 0])}\) und \(${vecTex([0, 1])}\)`, T`Along the axes \(${vecTex([1, 0])}\) and \(${vecTex([0, 1])}\)`), why: L(T`Stell 0° ein: \(${vecTex([1, 0])} M = ${vecTex(mulVec([1, 0], MDIR))}\) zeigt schräg nach oben.`, T`Set 0°: \(${vecTex([1, 0])} M = ${vecTex(mulVec([1, 0], MDIR))}\) points diagonally upwards.`) },
          { value: 'all', label: L('In jeder Richtung', 'In every direction'), why: L('Stell 20° ein: Die beiden Pfeile zeigen in verschiedene Richtungen.', 'Set 20°: the two arrows point in different directions.') }
        ],
        answer: 'diag',
        explain: L(T`<p>Bei 45° wird \(v\) dreimal so lang, bei 135° bleibt es genau, wie es ist. Nur entlang dieser beiden Geraden streckt \(M\), ohne zu drehen. (\(${vecTex([-1, 1])}\) und \(${vecTex([1, -1])}\) liegen auf derselben Geraden.)</p>`,
          T`<p>At 45° \(v\) becomes three times as long, at 135° it stays exactly as it is. Only along these two lines does \(M\) scale without turning. (\(${vecTex([-1, 1])}\) and \(${vecTex([1, -1])}\) lie on the same line.)</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Rechne nach: Mit welchem Faktor streckt \(M = ${matTex(MDIR)}\) den Vektor \(${vecTex([1, 1])}\)?</p>`, T`<p>Check it: by which factor does \(M = ${matTex(MDIR)}\) scale the vector \(${vecTex([1, 1])}\)?</p>`),
        answer: mulVec([1, 1], MDIR)[0],
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 6, message: L('6 ist die Summe der Einträge von (3; 3). Der Faktor ist die Zahl, mit der man (1; 1) multipliziert.', '6 is the sum of the entries of (3, 3). The factor is the number you multiply (1, 1) by.') },
          { value: 2, message: L('2 ist ein Eintrag von M. Rechne zuerst (1; 1)M aus.', '2 is an entry of M. Work out (1, 1)M first.') }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet der erste Eintrag von \(${vecTex([1, 1])} M\)?</p>`, T`<p>What is the first entry of \(${vecTex([1, 1])} M\)?</p>`),
          options: [{ value: 'a', label: T`\(1 \cdot 2 + 1 \cdot 1 = 3\)` }, { value: 'b', label: '2' }, { value: 'c', label: '4' }],
          answer: 'a',
          explain: L('Zeile mal erste Spalte: 1 · 2 + 1 · 1. Der zweite Eintrag ist ebenfalls 3.', 'Row times first column: 1 · 2 + 1 · 1. The second entry is 3 as well.')
        },
        explain: L(T`<p>\(${vecTex([1, 1])} M = ${vecTex(mulVec([1, 1], MDIR))} = 3 \cdot ${vecTex([1, 1])}\): Eigenwert 3. Ebenso \(${vecTex([1, -1])} M = ${vecTex(mulVec([1, -1], MDIR))}\): Eigenwert 1.</p>`,
          T`<p>\(${vecTex([1, 1])} M = ${vecTex(mulVec([1, 1], MDIR))} = 3 \cdot ${vecTex([1, 1])}\): eigenvalue 3. Likewise \(${vecTex([1, -1])} M = ${vecTex(mulVec([1, -1], MDIR))}\): eigenvalue 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zurück zu stochastischen Matrizen. In Lektion 2 erfüllte \(\pi = ${vecTex(VENUE_PI)}\) die Gleichung \(\pi P = \pi\) für</p>\[P = ${matTex(VENUE)}.\]<p>Was ist \(\pi\) also für \(P\)?</p>`,
          T`<p>Back to stochastic matrices. In lesson 2, \(\pi = ${vecTex(VENUE_PI)}\) satisfied \(\pi P = \pi\) for</p>\[P = ${matTex(VENUE)}.\]<p>So what is \(\pi\) for \(P\)?</p>`),
        options: [
          { value: 'one', label: L('Ein Eigenvektor mit Eigenwert 1', 'An eigenvector with eigenvalue 1') },
          { value: 'entry', label: L(T`Ein Eigenvektor mit Eigenwert \(${tex(0.75)}\)`, T`An eigenvector with eigenvalue \(${tex(0.75)}\)`), why: L(T`\(${tex(0.75)}\) ist ein Eintrag von \(\pi\), kein Streckfaktor. \(\pi P = \pi\) heißt \(\pi P = 1 \cdot \pi\).`, T`\(${tex(0.75)}\) is an entry of \(\pi\), not a scaling factor. \(\pi P = \pi\) means \(\pi P = 1 \cdot \pi\).`) },
          { value: 'not', label: L('Kein Eigenvektor – π ist ja eine Verteilung', 'Not an eigenvector – π is a distribution'), why: L('Auch eine Verteilung ist ein Vektor. Unverändert bleiben heißt: mit dem Faktor 1 gestreckt.', 'A distribution is a vector too. Staying unchanged means being scaled by a factor of 1.') }
        ],
        answer: 'one',
        explain: L(T`<p>Fixvektoren sind genau die Eigenvektoren zum Eigenwert 1: \(\pi P = 1 \cdot \pi\).</p>`, T`<p>Fixed vectors are exactly the eigenvectors with eigenvalue 1: \(\pi P = 1 \cdot \pi\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Hat jede stochastische Matrix den Eigenwert 1? Ein Trick mit der Spaltensicht aus Level 7: \(P\) mal eine Spalte rechnet in jeder Zeile „Zeile mal Spalte“. Was ergibt</p>\[${matTex(VENUE)}\, ${ONES}\;?\]`,
          T`<p>Does every stochastic matrix have the eigenvalue 1? A trick with the column view from level 7: \(P\) times a column computes “row times column” in every row. What is</p>\[${matTex(VENUE)}\, ${ONES}\;?\]`),
        options: [
          { value: 'ones', label: T`\(${ONES}\)` + L(' – wieder lauter Einsen', ' – all ones again') },
          { value: 'cols', label: T`\(\begin{pmatrix} ${tex(1.2)} \\ ${tex(0.8)} \end{pmatrix}\)`, why: L('Das sind die Spaltensummen 0,9 + 0,3 und 0,1 + 0,7. Gerechnet wird aber Zeile mal Spalte.', 'Those are the column sums 0.9 + 0.3 and 0.1 + 0.7. But the rule is row times column.') },
          { value: 'pi', label: T`\(\begin{pmatrix} ${tex(0.75)} \\ ${tex(0.25)} \end{pmatrix}\)`, why: L('Das ist π. Jede Zeile mal die Einser-Spalte ergibt einfach ihre Zeilensumme.', 'That is π. Each row times the column of ones simply gives its row sum.') }
        ],
        answer: 'ones',
        explain: L(T`<p>Jede Zeile summiert sich zu 1, also bleibt die Spalte aus Einsen unverändert: Eigenwert 1 – bei jeder stochastischen Matrix. Für Spalten und Zeilen hat eine Matrix dieselben Eigenwerte, also gibt es auch eine Zeile mit \(\pi P = \pi\). Ein Satz der linearen Algebra (Perron–Frobenius) garantiert sogar eine mit Einträgen \(\ge 0\): Jede Kette mit endlich vielen Zuständen hat einen Fixvektor.</p>`,
          T`<p>Every row sums to 1, so the column of ones stays unchanged: eigenvalue 1 – for every stochastic matrix. A matrix has the same eigenvalues for columns and for rows, so there is also a row with \(\pi P = \pi\). A theorem of linear algebra (Perron–Frobenius) even guarantees one with entries \(\ge 0\): every chain with finitely many states has a fixed vector.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Neben \(\pi\) hat \(P = ${matTex(VENUE)}\) einen zweiten Eigenvektor: \(${vecTex([1, -1])}\). Mit welchem Faktor wird er gestreckt?</p>`, T`<p>Besides \(\pi\), \(P = ${matTex(VENUE)}\) has a second eigenvector: \(${vecTex([1, -1])}\). By which factor is it scaled?</p>`),
        answer: VENUE_L2,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Der Eigenwert 1 gehört zu π. Rechne (1; −1)P aus.', 'The eigenvalue 1 belongs to π. Work out (1, −1)P.') },
          { value: VENUE[0][0] + VENUE[1][0], message: L('Achte auf das Minus: 1 · 0,9 + (−1) · 0,3.', 'Mind the minus: 1 · 0.9 + (−1) · 0.3.') }
        ],
        scaffold: {
          body: L(T`<p>Wie lautet der erste Eintrag von \(${vecTex([1, -1])} P\)?</p>`, T`<p>What is the first entry of \(${vecTex([1, -1])} P\)?</p>`),
          options: [
            { value: 'a', label: T`\(${tex(0.9)} - ${tex(0.3)} = ${tex(VENUE_L2)}\)` },
            { value: 'b', label: T`\(${tex(0.9)} + ${tex(0.3)} = ${tex(1.2)}\)`, why: L('Der zweite Eintrag von (1; −1) ist −1 – der Summand wird abgezogen.', 'The second entry of (1, −1) is −1 – the term is subtracted.') },
            { value: 'c', label: T`\(${tex(0.9)} - ${tex(0.1)} = ${tex(0.8)}\)`, why: L('Das ist die erste Zeile. Gerechnet wird mit der ersten Spalte (0,9; 0,3).', 'That is the first row. The calculation uses the first column (0.9, 0.3).') }
          ],
          answer: 'a',
          explain: L('Die erste Spalte (0,9; 0,3), gewichtet mit 1 und −1.', 'The first column (0.9, 0.3), weighted by 1 and −1.')
        },
        explain: L(T`<p>\(${vecTex([1, -1])} P = ${vecTex(mulVec([1, -1], VENUE))} = ${tex(VENUE_L2)} \cdot ${vecTex([1, -1])}\): Eigenwert \(${tex(VENUE_L2)}\).</p>`,
          T`<p>\(${vecTex([1, -1])} P = ${vecTex(mulVec([1, -1], VENUE))} = ${tex(VENUE_L2)} \cdot ${vecTex([1, -1])}\): eigenvalue \(${tex(VENUE_L2)}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`\(P = ${matTex(VENUE)}\) hat den Fixvektor \(\pi = ${vecTex(VENUE_PI)}\) (Eigenwert 1) und den Eigenvektor \(${vecTex([1, -1])}\) mit Eigenwert \(${tex(VENUE_L2)}\).`,
          T`\(P = ${matTex(VENUE)}\) has the fixed vector \(\pi = ${vecTex(VENUE_PI)}\) (eigenvalue 1) and the eigenvector \(${vecTex([1, -1])}\) with eigenvalue \(${tex(VENUE_L2)}\).`),
        body: L(T`<p>Warum ist gerade \(${vecTex([1, -1])}\) wichtig? Der Abstand \(p_n - \pi\) zweier Verteilungen hat Einträge mit Summe 0 – bei zwei Zuständen ist er also ein Vielfaches von \(${vecTex([1, -1])}\). Was macht ein Schritt mit diesem Abstand?</p>`,
          T`<p>Why does \(${vecTex([1, -1])}\) matter so much? The gap \(p_n - \pi\) between two distributions has entries that sum to 0 – with two states it is therefore a multiple of \(${vecTex([1, -1])}\). What does one step do to this gap?</p>`),
        options: [
          { value: 'times', label: L(T`Er wird mit \(${tex(VENUE_L2)}\) multipliziert`, T`It is multiplied by \(${tex(VENUE_L2)}\)`) },
          { value: 'minus', label: L(T`Er wird um \(${tex(VENUE_L2)}\) kleiner`, T`It gets smaller by \(${tex(VENUE_L2)}\)`), why: L('Ein Eigenvektor wird gestreckt, nicht verschoben: Faktor statt Abzug.', 'An eigenvector is scaled, not shifted: a factor, not a subtraction.') },
          { value: 'same', label: L('Er bleibt gleich', 'It stays the same'), why: L('Gleich bleibt nur π selbst (Eigenwert 1). Der Abstand gehört zum Eigenwert 0,6.', 'Only π itself stays the same (eigenvalue 1). The gap belongs to the eigenvalue 0.6.') }
        ],
        answer: 'times',
        explain: L(T`<p>\(p_{n+1} - \pi = p_n P - \pi P = (p_n - \pi) P = ${tex(VENUE_L2)} \cdot (p_n - \pi)\). Darum schrumpft der Abstand bei jedem Schritt um denselben Faktor: den zweiten Eigenwert.</p>`,
          T`<p>\(p_{n+1} - \pi = p_n P - \pi P = (p_n - \pi) P = ${tex(VENUE_L2)} \cdot (p_n - \pi)\). That is why the gap shrinks by the same factor at every step: the second eigenvalue.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Jetzt der Markt vom Anfang der Lektion (ruhig, hektisch):</p>\[P = ${matTex(MARKET)}.\]<p>Mit welchem Faktor wird \(${vecTex([1, -1])}\) gestreckt?</p>`, T`<p>Now the market from the start of the lesson (calm, hectic):</p>\[P = ${matTex(MARKET)}.\]<p>By which factor is \(${vecTex([1, -1])}\) scaled?</p>`),
        answer: MARKET_L2,
        percentHint: false,
        mistakes: [
          { value: MARKET[0][0] + MARKET[1][0], message: L('Achte auf das Minus: 0,9 − 0,5.', 'Mind the minus: 0.9 − 0.5.') },
          { value: 1, message: L('Der Eigenwert 1 gehört zum Fixvektor.', 'The eigenvalue 1 belongs to the fixed vector.') }
        ],
        explain: L(T`<p>\(${vecTex([1, -1])} P = ${vecTex(mulVec([1, -1], MARKET))}\), also der Faktor \(${tex(MARKET_L2)}\) – genau der Faktor, um den der Abstand am Anfang der Lektion schrumpfte. Kurzformel für zwei Zustände: Summe der Diagonaleinträge minus 1, hier \(${tex(0.9)} + ${tex(0.5)} - 1 = ${tex(MARKET_L2)}\).</p>`,
          T`<p>\(${vecTex([1, -1])} P = ${vecTex(mulVec([1, -1], MARKET))}\), so the factor is \(${tex(MARKET_L2)}\) – exactly the factor by which the gap shrank at the start of the lesson. Shortcut for two states: the sum of the diagonal entries minus 1, here \(${tex(0.9)} + ${tex(0.5)} - 1 = ${tex(MARKET_L2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Spread aus Lektion 1 (eng, weit): \(P = ${matTex(SPREAD)}\), Fixvektor \(\pi = ${vecTex(SPREAD_PI)}\). Start: sicher eng, \(p_0 = ${vecTex([1, 0])}\) – der erste Eintrag liegt also \(${tex(1 - SPREAD_PI[0])}\) über \(${tex(SPREAD_PI[0])}\). Wie weit liegt der erste Eintrag von \(p_2\) über \(${tex(SPREAD_PI[0])}\)?</p>`,
          T`<p>The spread from lesson 1 (narrow, wide): \(P = ${matTex(SPREAD)}\), fixed vector \(\pi = ${vecTex(SPREAD_PI)}\). Start: certainly narrow, \(p_0 = ${vecTex([1, 0])}\) – so the first entry lies \(${tex(1 - SPREAD_PI[0])}\) above \(${tex(SPREAD_PI[0])}\). How far above \(${tex(SPREAD_PI[0])}\) is the first entry of \(p_2\)?</p>`),
        answer: (1 - SPREAD_PI[0]) * SPREAD_L2 * SPREAD_L2,
        mistakes: [
          { value: (1 - SPREAD_PI[0]) * SPREAD_L2, message: L('Das ist der Abstand nach einem Schritt.', 'That is the gap after one step.') },
          { value: SPREAD_L2 * SPREAD_L2, message: L('Der Faktor wirkt auf den Abstand am Start, 0,6.', 'The factor acts on the starting gap, 0.6.') },
          { value: SP2[0], message: L('Das ist der Eintrag von p₂ selbst. Gefragt ist sein Abstand zu 0,4.', 'That is the entry of p₂ itself. The question asks for its gap to 0.4.') }
        ],
        explain: L(T`<p>Faktor: \(${tex(0.7)} + ${tex(0.8)} - 1 = ${tex(SPREAD_L2)}\). Nach zwei Schritten: \(${tex(0.6)} \cdot ${tex(SPREAD_L2)}^2 = ${tex((1 - SPREAD_PI[0]) * SPREAD_L2 * SPREAD_L2)}\). Probe: \(p_2 = ${vecTex(SP2)}\), und \(${tex(SP2[0])} - ${tex(0.4)} = ${tex(SP2[0] - 0.4)}\).</p>`,
          T`<p>Factor: \(${tex(0.7)} + ${tex(0.8)} - 1 = ${tex(SPREAD_L2)}\). After two steps: \(${tex(0.6)} \cdot ${tex(SPREAD_L2)}^2 = ${tex((1 - SPREAD_PI[0]) * SPREAD_L2 * SPREAD_L2)}\). Check: \(p_2 = ${vecTex(SP2)}\), and \(${tex(SP2[0])} - ${tex(0.4)} = ${tex(SP2[0] - 0.4)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4: computing fixed vectors ----------

  const TOP = [[0.8, 0.2], [0.3, 0.7]];
  const TOP_PI = pi2(0.2, 0.3);
  const C5 = [[0.7, 0.3], [0.1, 0.9]];
  const TICKS = [[0.7, 0.3, 0], [0.5, 0.3, 0.2], [0, 0.3, 0.7]];
  const TICKS_PI = [0.5, 0.3, 0.2];
  const TICK_LABELS = [L('1 Tick', '1 tick'), L('2 Ticks', '2 ticks'), L('3 Ticks', '3 ticks')];
  const WEATHER = [[0.5, 0.5], [0.2, 0.8]];
  const N3 = [[0.6, 0.4, 0], [0.4, 0.4, 0.2], [0, 0.4, 0.6]];
  const N3_PI = [0.4, 0.4, 0.2];
  const PIS = vecTex([T`\pi_1`, T`\pi_2`]);

  SL.registerCardLesson({
    id: 'wz8-fix-berechnen',
    area: AREA,
    level: 8,
    order: 4,
    title: L('Fixvektoren berechnen', 'Computing fixed vectors'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Deine Limit-Order steht im Orderbuch entweder <strong>vorn</strong> (zum besten Preis) oder <strong>dahinter</strong>. Steht sie vorn, bleibt sie die nächste Sekunde mit 80 % vorn; mit 20 % wird sie überboten. Steht sie dahinter, holst du sie mit 30 % wieder nach vorn.</p><p>Welchen Anteil der Zeit steht sie auf lange Sicht vorn? Schätze.</p>',
          '<p>Your limit order sits in the order book either <strong>at the top</strong> (at the best price) or <strong>behind</strong>. If it is at the top, it stays there for the next second with 80%; with 20% someone outbids you. If it is behind, you move it back to the top with 30%.</p><p>What share of the time is it at the top in the long run? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback: (v) => L('Deine Schätzung: <strong>' + v + ' %</strong>. Zwei Karten weiter rechnest du den genauen Wert aus.', 'Your estimate: <strong>' + v + '%</strong>. Two cards from now you will work out the exact value.')
      },
      {
        type: 'choice',
        given: L('Deine Limit-Order steht jede Sekunde vorn (zum besten Preis) oder dahinter; vorn bleibt sie mit 80 % vorn und wird mit 20 % überboten; dahinter holst du sie mit 30 % wieder nach vorn.',
          'Each second your limit order is at the top (at the best price) or behind; at the top it stays there with 80% and is outbid with 20%; from behind you move it back to the top with 30%.'),
        body: L('<p>Ohne Rechnung: Wo steht deine Order auf lange Sicht öfter?</p>', '<p>Without calculating: where is your order more often in the long run?</p>'),
        options: [
          { value: 'top', label: L('Vorn', 'At the top') },
          { value: 'behind', label: L('Dahinter', 'Behind'), why: L('Nach hinten geht es nur mit 20 % pro Sekunde, nach vorn mit 30 %. Du kommst also schneller zurück, als du verdrängt wirst.', 'You are pushed back with only 20% per second, but return with 30%. So you come back faster than you are pushed out.') },
          { value: 'same', label: L('Gleich oft', 'Equally often'), why: L('Das gälte bei gleichen Übergängen in beide Richtungen. Hier kommst du mit 30 % zurück und wirst nur mit 20 % verdrängt.', 'That would hold with equal transitions in both directions. Here you return with 30% and are pushed out with only 20%.') }
        ],
        answer: 'top',
        explain: L('<p>Vorn. Im Gleichgewicht muss der Strom nach hinten (0,2 · Anteil vorn) so groß sein wie der Strom nach vorn (0,3 · Anteil dahinter). Das geht nur, wenn „vorn“ den größeren Anteil hat.</p>',
          '<p>At the top. In equilibrium the flow backwards (0.2 · share at the top) must equal the flow forwards (0.3 · share behind). That only works if “at the top” has the larger share.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Schreib die Anteile als \(\pi = ${PIS}\) (vorn, dahinter). Die Ströme gleichen sich aus, und die Anteile summieren sich zu 1:</p>\[${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2, \qquad \pi_1 + \pi_2 = 1.\]<p>Wie groß ist \(\pi_1\)?</p>`,
          T`<p>Write the shares as \(\pi = ${PIS}\) (at the top, behind). The flows balance, and the shares sum to 1:</p>\[${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2, \qquad \pi_1 + \pi_2 = 1.\]<p>What is \(\pi_1\)?</p>`),
        answer: TOP_PI[0],
        mistakes: [
          { value: TOP_PI[1], message: L('Das ist π₂, der Anteil dahinter.', 'That is π₂, the share behind.') },
          { value: 0.5, message: L('Gleich große Anteile gäbe es nur bei gleichen Übergängen.', 'Equal shares would need equal transitions.') }
        ],
        scaffold: {
          body: L(T`<p>Aus \(${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2\) folgt \(\pi_1 = c \cdot \pi_2\). Wie groß ist \(c\)?</p>`, T`<p>From \(${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2\) it follows that \(\pi_1 = c \cdot \pi_2\). What is \(c\)?</p>`),
          options: [{ value: 'a', label: num(1.5) }, { value: 'b', label: T`\(\tfrac23\)`, why: L('Umgekehrt: Teile beide Seiten durch 0,2, nicht durch 0,3.', 'The other way round: divide both sides by 0.2, not by 0.3.') }, { value: 'c', label: num(0.1), why: L('0,3 − 0,2 ist eine Differenz. Gesucht ist ein Verhältnis.', '0.3 − 0.2 is a difference. You need a ratio.') }],
          answer: 'a',
          explain: L('Teile durch 0,2: π₁ = 1,5 · π₂. Setze das jetzt in π₁ + π₂ = 1 ein.', 'Divide by 0.2: π₁ = 1.5 · π₂. Now substitute this into π₁ + π₂ = 1.')
        },
        explain: L(T`<p>\(\pi_1 = ${tex(1.5)}\,\pi_2\), eingesetzt: \(${tex(2.5)}\,\pi_2 = 1\), also \(\pi_2 = ${tex(TOP_PI[1])}\) und \(\pi_1 = ${tex(TOP_PI[0])}\). Deine Order steht auf lange Sicht 60 % der Zeit vorn – vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(\pi_1 = ${tex(1.5)}\,\pi_2\), substituted: \(${tex(2.5)}\,\pi_2 = 1\), so \(\pi_2 = ${tex(TOP_PI[1])}\) and \(\pi_1 = ${tex(TOP_PI[0])}\). In the long run your order is at the top 60% of the time – compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Dasselbe direkt aus \(\pi P = \pi\) mit</p>\[P = ${matTex(TOP)}.\]<p>Welche Gleichung steht im ersten Eintrag?</p>`, T`<p>The same directly from \(\pi P = \pi\) with</p>\[P = ${matTex(TOP)}.\]<p>Which equation sits in the first entry?</p>`),
        options: [
          { value: 'col', label: T`\(${tex(0.8)}\,\pi_1 + ${tex(0.3)}\,\pi_2 = \pi_1\)` },
          { value: 'row', label: T`\(${tex(0.8)}\,\pi_1 + ${tex(0.2)}\,\pi_2 = \pi_1\)`, why: L('Das multipliziert π mit der ersten Zeile. πP nimmt aber die erste Spalte: 0,8 und 0,3.', 'That multiplies π by the first row. But πP takes the first column: 0.8 and 0.3.') },
          { value: 'sum', label: T`\(${tex(0.8)}\,\pi_1 + ${tex(0.2)}\,\pi_1 = \pi_1\)`, why: L('Das ist nur die Zeilensumme 0,8 + 0,2 = 1 – das stimmt immer und hilft nicht weiter.', 'That is just the row sum 0.8 + 0.2 = 1 – it is always true and does not help.') }
        ],
        answer: 'col',
        explain: L(T`<p>\(${tex(0.8)}\,\pi_1 + ${tex(0.3)}\,\pi_2 = \pi_1 \iff ${tex(0.3)}\,\pi_2 = ${tex(0.2)}\,\pi_1\) – genau die Strombilanz von eben. „\(\pi P = \pi\)“ und „die Ströme gleichen sich aus“ sagen dasselbe.</p>`,
          T`<p>\(${tex(0.8)}\,\pi_1 + ${tex(0.3)}\,\pi_2 = \pi_1 \iff ${tex(0.3)}\,\pi_2 = ${tex(0.2)}\,\pi_1\) – exactly the flow balance from before. “\(\pi P = \pi\)” and “the flows balance” say the same thing.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Gleiche Methode, neue Zahlen:</p>\[P = ${matTex(C5)}.\]<p>Wie groß ist \(\pi_1\)?</p>`, T`<p>Same method, new numbers:</p>\[P = ${matTex(C5)}.\]<p>What is \(\pi_1\)?</p>`),
        answer: pi2(0.3, 0.1)[0],
        mistakes: [
          { value: pi2(0.3, 0.1)[1], message: L('Das ist π₂. Zustand 1 wird schneller verlassen (0,3) als Zustand 2 (0,1).', 'That is π₂. State 1 is left faster (0.3) than state 2 (0.1).') },
          { value: 1 / 3, message: L('Das ist das Verhältnis π₁ : π₂. Die Anteile müssen sich noch zu 1 summieren.', 'That is the ratio π₁ : π₂. The shares still have to sum to 1.') }
        ],
        scaffold: {
          body: L('<p>Welche Strombilanz gilt?</p>', '<p>Which flow balance holds?</p>'),
          options: [
            { value: 'a', label: T`\(${tex(0.3)}\,\pi_1 = ${tex(0.1)}\,\pi_2\)` },
            { value: 'b', label: T`\(${tex(0.7)}\,\pi_1 = ${tex(0.9)}\,\pi_2\)`, why: L('0,7 und 0,9 sind die Wahrscheinlichkeiten fürs Bleiben. Die Ströme sind die Wechsel.', '0.7 and 0.9 are the probabilities of staying. The flows are the switches.') },
            { value: 'c', label: T`\(${tex(0.3)}\,\pi_2 = ${tex(0.1)}\,\pi_1\)`, why: L('Der Strom aus Zustand 1 ist 0,3 · π₁ – die Anteile gehören zu ihren eigenen Zuständen.', 'The flow out of state 1 is 0.3 · π₁ – each share belongs to its own state.') }
          ],
          answer: 'a',
          explain: L('Aus Zustand 1 weg mit 0,3, aus Zustand 2 weg mit 0,1.', 'Out of state 1 with 0.3, out of state 2 with 0.1.')
        },
        explain: L(T`<p>\(${tex(0.3)}\,\pi_1 = ${tex(0.1)}\,\pi_2 \Rightarrow \pi_2 = 3\pi_1 \Rightarrow 4\pi_1 = 1 \Rightarrow \pi_1 = ${tex(0.25)}\). Allgemein gilt bei zwei Zuständen mit \(a = P(1 \to 2)\) und \(b = P(2 \to 1)\):</p>\[\pi = \left(\frac{b}{a+b}${SEP}\frac{a}{a+b}\right).\]`,
          T`<p>\(${tex(0.3)}\,\pi_1 = ${tex(0.1)}\,\pi_2 \Rightarrow \pi_2 = 3\pi_1 \Rightarrow 4\pi_1 = 1 \Rightarrow \pi_1 = ${tex(0.25)}\). In general, for two states with \(a = P(1 \to 2)\) and \(b = P(2 \to 1)\):</p>\[\pi = \left(\frac{b}{a+b}${SEP}\frac{a}{a+b}\right).\]`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(\pi P = \pi\) liefert bei zwei Zuständen zwei Gleichungen. Warum brauchst du trotzdem noch \(\pi_1 + \pi_2 = 1\)?</p>`, T`<p>With two states, \(\pi P = \pi\) gives two equations. Why do you still need \(\pi_1 + \pi_2 = 1\)?</p>`),
        options: [
          { value: 'same', label: L('Beide Gleichungen sagen dasselbe – erst die Summe legt die Größe fest', 'Both equations say the same thing – only the sum fixes the size') },
          { value: 'contra', label: L('Die beiden Gleichungen widersprechen sich', 'The two equations contradict each other'), why: L('Sie widersprechen sich nicht – π = (0,6; 0,4) erfüllt beide. Sie sind nur gleichwertig.', 'They do not contradict each other – π = (0.6, 0.4) satisfies both. They are merely equivalent.') },
          { value: 'check', label: L('Gar nicht – die Summe ist nur eine Probe', 'You don’t – the sum is just a check'), why: L('Ohne sie wäre auch (1,2; 0,8) oder (60; 40) eine Lösung – jedes Vielfache, wie in Lektion 2.', 'Without it, (1.2, 0.8) or (60, 40) would be solutions too – every multiple, as in lesson 2.') }
        ],
        answer: 'same',
        explain: L(T`<p>Beim Order-Beispiel lautet die zweite Gleichung \(${tex(0.2)}\,\pi_1 + ${tex(0.7)}\,\pi_2 = \pi_2\), also wieder \(${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2\). Eine Gleichung aus \(\pi P = \pi\) ist immer überflüssig; ihren Platz nimmt \(\pi_1 + \pi_2 = 1\) ein. Bei drei Zuständen genauso.</p>`,
          T`<p>In the order example the second equation reads \(${tex(0.2)}\,\pi_1 + ${tex(0.7)}\,\pi_2 = \pi_2\), so again \(${tex(0.2)}\,\pi_1 = ${tex(0.3)}\,\pi_2\). One equation from \(\pi P = \pi\) is always redundant; \(\pi_1 + \pi_2 = 1\) takes its place. The same holds for three states.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt drei Zustände: Der Spread einer Aktie beträgt 1, 2 oder 3 Ticks und ändert sich jede Sekunde so:</p>\[P = ${matTex(TICKS)}.\]<p>Welche Gleichung liefert der <strong>erste</strong> Eintrag von \(\pi P = \pi\)?</p>`,
          T`<p>Now three states: the spread of a share is 1, 2 or 3 ticks and changes every second like this:</p>\[P = ${matTex(TICKS)}.\]<p>Which equation does the <strong>first</strong> entry of \(\pi P = \pi\) give?</p>`),
        options: [
          { value: 'col', label: T`\(${tex(0.7)}\,\pi_1 + ${tex(0.5)}\,\pi_2 + 0\,\pi_3 = \pi_1\)` },
          { value: 'row', label: T`\(${tex(0.7)}\,\pi_1 + ${tex(0.3)}\,\pi_2 + 0\,\pi_3 = \pi_1\)`, why: L('Das ist die erste Zeile. Für πP brauchst du die erste Spalte: 0,7; 0,5; 0.', 'That is the first row. For πP you need the first column: 0.7, 0.5, 0.') },
          { value: 'diag', label: T`\(${tex(0.7)}\,\pi_1 = \pi_1\)`, why: L('Auch aus Zustand 2 kommt man nach Zustand 1, mit 0,5. Dieser Zufluss gehört dazu.', 'You can also reach state 1 from state 2, with 0.5. That inflow belongs in the equation.') }
        ],
        answer: 'col',
        explain: L(T`<p>Die erste Spalte \(${vecTex(TICKS.map((r) => r[0]))}\) sammelt alles, was in Zustand 1 landet.</p>`, T`<p>The first column \(${vecTex(TICKS.map((r) => r[0]))}\) collects everything that lands in state 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus \(${tex(0.7)}\,\pi_1 + ${tex(0.5)}\,\pi_2 = \pi_1\) folgt \(\pi_2 = c \cdot \pi_1\). Wie groß ist \(c\)?</p>`, T`<p>From \(${tex(0.7)}\,\pi_1 + ${tex(0.5)}\,\pi_2 = \pi_1\) it follows that \(\pi_2 = c \cdot \pi_1\). What is \(c\)?</p>`),
        answer: TICKS[0][1] / TICKS[1][0],
        percentHint: false,
        mistakes: [
          { value: TICKS[1][0] / TICKS[0][1], message: L('Umgekehrt: Aus 0,5π₂ = 0,3π₁ folgt π₂ = (0,3 : 0,5)π₁.', 'The other way round: 0.5π₂ = 0.3π₁ gives π₂ = (0.3 ÷ 0.5)π₁.') },
          { value: 0.7 / 0.5, message: L('Ziehe zuerst 0,7π₁ auf beiden Seiten ab.', 'First subtract 0.7π₁ from both sides.') }
        ],
        scaffold: {
          body: L(T`<p>Ziehe auf beiden Seiten \(${tex(0.7)}\,\pi_1\) ab. Was bleibt?</p>`, T`<p>Subtract \(${tex(0.7)}\,\pi_1\) from both sides. What is left?</p>`),
          options: [
            { value: 'a', label: T`\(${tex(0.5)}\,\pi_2 = ${tex(0.3)}\,\pi_1\)` },
            { value: 'b', label: T`\(${tex(0.5)}\,\pi_2 = ${tex(1.7)}\,\pi_1\)`, why: L('Abziehen, nicht addieren: π₁ − 0,7π₁.', 'Subtract, do not add: π₁ − 0.7π₁.') },
            { value: 'c', label: T`\(${tex(0.5)}\,\pi_2 = ${tex(0.7)}\,\pi_1\)`, why: L('Rechts steht π₁ − 0,7π₁, nicht 0,7π₁.', 'The right-hand side is π₁ − 0.7π₁, not 0.7π₁.') }
          ],
          answer: 'a',
          explain: L('π₁ − 0,7π₁ = 0,3π₁. Jetzt noch durch 0,5 teilen.', 'π₁ − 0.7π₁ = 0.3π₁. Now divide by 0.5.')
        },
        explain: L(T`<p>\(${tex(0.5)}\,\pi_2 = ${tex(0.3)}\,\pi_1 \Rightarrow \pi_2 = ${tex(TICKS[0][1] / TICKS[1][0])}\,\pi_1\).</p>`, T`<p>\(${tex(0.5)}\,\pi_2 = ${tex(0.3)}\,\pi_1 \Rightarrow \pi_2 = ${tex(TICKS[0][1] / TICKS[1][0])}\,\pi_1\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Aus dem vorherigen Schritt gilt \(\pi_2 = ${tex(TICKS[0][1] / TICKS[1][0])}\,\pi_1\).`,
          T`From the previous step, \(\pi_2 = ${tex(TICKS[0][1] / TICKS[1][0])}\,\pi_1\).`),
        body: L(T`<p>Die dritte Spalte liefert genauso \(${tex(0.2)}\,\pi_2 = ${tex(0.3)}\,\pi_3\), also \(\pi_3 = \tfrac23\,\pi_2 = ${tex(0.4)}\,\pi_1\). Mit \(\pi_1 + \pi_2 + \pi_3 = 1\): Wie groß ist \(\pi_1\)?</p>`,
          T`<p>In the same way the third column gives \(${tex(0.2)}\,\pi_2 = ${tex(0.3)}\,\pi_3\), so \(\pi_3 = \tfrac23\,\pi_2 = ${tex(0.4)}\,\pi_1\). With \(\pi_1 + \pi_2 + \pi_3 = 1\): what is \(\pi_1\)?</p>`),
        answer: 1 / (1 + 0.6 + 0.4),
        mistakes: [
          { value: 1 / 3, message: L('Gleich groß sind die Anteile hier nicht: π₂ = 0,6π₁ und π₃ = 0,4π₁.', 'The shares are not equal here: π₂ = 0.6π₁ and π₃ = 0.4π₁.') },
          { value: 1, message: L('Du hast π₁ selbst vergessen: π₁ + 0,6π₁ + 0,4π₁ = 2π₁.', 'You forgot π₁ itself: π₁ + 0.6π₁ + 0.4π₁ = 2π₁.') }
        ],
        hint: L('Setze π₂ und π₃ in die Summe ein: π₁ + 0,6π₁ + 0,4π₁ = 1.', 'Substitute π₂ and π₃ into the sum: π₁ + 0.6π₁ + 0.4π₁ = 1.'),
        explain: L(T`<p>\(\pi_1\,(1 + ${tex(0.6)} + ${tex(0.4)}) = 2\pi_1 = 1 \Rightarrow \pi_1 = ${tex(0.5)}\), dann \(\pi_2 = ${tex(0.3)}\) und \(\pi_3 = ${tex(0.2)}\):</p>\[\pi = ${vecTex(TICKS_PI)}.\]<p>Probe mit der mittleren Spalte: \(${tex(0.3)} \cdot (${tex(0.5)} + ${tex(0.3)} + ${tex(0.2)}) = ${tex(0.3)}\).</p>`,
          T`<p>\(\pi_1\,(1 + ${tex(0.6)} + ${tex(0.4)}) = 2\pi_1 = 1 \Rightarrow \pi_1 = ${tex(0.5)}\), then \(\pi_2 = ${tex(0.3)}\) and \(\pi_3 = ${tex(0.2)}\):</p>\[\pi = ${vecTex(TICKS_PI)}.\]<p>Check with the middle column: \(${tex(0.3)} \cdot (${tex(0.5)} + ${tex(0.3)} + ${tex(0.2)}) = ${tex(0.3)}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Spread von 1, 2 oder 3 Ticks, Wechsel jede Sekunde nach \(P = ${matTex(TICKS)}\); jeder Schritt rechnet \(p_{n+1} = p_n P\).`,
          T`Spread of 1, 2 or 3 ticks, changing every second according to \(P = ${matTex(TICKS)}\); each step computes \(p_{n+1} = p_n P\).`),
        body: L(T`<p>Prüfe das Ergebnis mit der Iteration aus Lektion 1: Rechne etwa zehn Schritte, gern von beiden Starts aus. Wohin läuft \(p_n\)?</p>`, T`<p>Check the result with the iteration from lesson 1: take about ten steps, from both starts if you like. Where does \(p_n\) go?</p>`),
        widget: (el, api) => iterateWidget(el, api, { P: TICKS, labels: TICK_LABELS, starts: [{ label: TICK_LABELS[0], p: [1, 0, 0] }, { label: TICK_LABELS[2], p: [0, 0, 1] }], pi: TICKS_PI }),
        options: [
          { value: 'pi', label: T`\(\approx ${vecTex(TICKS_PI)}\)` },
          { value: 'start', label: T`\(${vecTex([1, 0, 0])}\)`, why: L('Das ist nur der Start „1 Tick“. Schon nach einem Schritt sieht es anders aus.', 'That is only the start “1 tick”. After a single step it already looks different.') },
          { value: 'equal', label: T`\(${THIRDS}\)`, why: L('Schau auf die Kurven: Sie laufen zu drei verschiedenen Höhen.', 'Look at the curves: they head for three different heights.') }
        ],
        answer: 'pi',
        explain: L('<p>Rechnung und Iteration passen zusammen. Die Rechnung liefert den Fixvektor exakt; die Iteration zeigt, dass die Kette auch wirklich dorthin läuft.</p>',
          '<p>Calculation and iteration agree. The calculation gives the fixed vector exactly; the iteration shows that the chain really does go there.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Das Wetter ist an jedem Tag sonnig oder regnerisch (Reihenfolge: sonnig, Regen):</p>\[P = ${matTex(WEATHER)}.\]<p>Welcher Anteil der Tage ist auf lange Sicht sonnig?</p>`, T`<p>Each day the weather is sunny or rainy (order: sunny, rainy):</p>\[P = ${matTex(WEATHER)}.\]<p>What share of the days is sunny in the long run?</p>`),
        answer: pi2(0.5, 0.2)[0],
        answerText: L('2/7 ≈ 0,286', '2/7 ≈ 0.286'),
        mistakes: [
          { value: pi2(0.5, 0.2)[1], message: L('Das ist der Anteil der Regentage.', 'That is the share of rainy days.') },
          { value: 0.5, message: L('0,5 ist eine Übergangswahrscheinlichkeit, kein Anteil auf lange Sicht.', '0.5 is a transition probability, not a long-run share.') }
        ],
        explain: L(T`<p>\(${tex(0.5)}\,\pi_1 = ${tex(0.2)}\,\pi_2 \Rightarrow \pi_2 = ${tex(2.5)}\,\pi_1 \Rightarrow ${tex(3.5)}\,\pi_1 = 1 \Rightarrow \pi_1 = \tfrac27 \approx ${tex(2 / 7, 3)}\). Mit der Formel: \(\tfrac{b}{a+b} = \tfrac{${tex(0.2)}}{${tex(0.7)}}\).</p>`,
          T`<p>\(${tex(0.5)}\,\pi_1 = ${tex(0.2)}\,\pi_2 \Rightarrow \pi_2 = ${tex(2.5)}\,\pi_1 \Rightarrow ${tex(3.5)}\,\pi_1 = 1 \Rightarrow \pi_1 = \tfrac27 \approx ${tex(2 / 7, 3)}\). With the formula: \(\tfrac{b}{a+b} = \tfrac{${tex(0.2)}}{${tex(0.7)}}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Drei Zustände mit</p>\[P = ${matTex(N3)}.\]<p>Wie groß ist \(\pi_3\)?</p>`, T`<p>Three states with</p>\[P = ${matTex(N3)}.\]<p>What is \(\pi_3\)?</p>`),
        answer: N3_PI[2],
        mistakes: [
          { value: 1 / 3, message: L('Die drei Zustände sind nicht gleich häufig. Rechne mit der ersten und der dritten Spalte.', 'The three states are not equally frequent. Work with the first and the third column.') },
          { value: N3_PI[0], message: L('Das ist π₁ (und π₂). Für π₃ brauchst du noch die dritte Spalte.', 'That is π₁ (and π₂). For π₃ you still need the third column.') }
        ],
        explain: L(T`<p>Erste Spalte: \(${tex(0.6)}\,\pi_1 + ${tex(0.4)}\,\pi_2 = \pi_1 \Rightarrow \pi_2 = \pi_1\). Dritte Spalte: \(${tex(0.2)}\,\pi_2 + ${tex(0.6)}\,\pi_3 = \pi_3 \Rightarrow \pi_3 = ${tex(0.5)}\,\pi_2 = ${tex(0.5)}\,\pi_1\). Summe: \(${tex(2.5)}\,\pi_1 = 1\), also \(\pi = ${vecTex(N3_PI)}\) und \(\pi_3 = ${tex(N3_PI[2])}\).</p>`,
          T`<p>First column: \(${tex(0.6)}\,\pi_1 + ${tex(0.4)}\,\pi_2 = \pi_1 \Rightarrow \pi_2 = \pi_1\). Third column: \(${tex(0.2)}\,\pi_2 + ${tex(0.6)}\,\pi_3 = \pi_3 \Rightarrow \pi_3 = ${tex(0.5)}\,\pi_2 = ${tex(0.5)}\,\pi_1\). Sum: \(${tex(2.5)}\,\pi_1 = 1\), so \(\pi = ${vecTex(N3_PI)}\) and \(\pi_3 = ${tex(N3_PI[2])}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5: outlook on Markov chains ----------

  const THIN = L('dünn', 'thin');
  const NORMAL = L('normal', 'normal');
  const DEEP = L('tief', 'deep');
  const BOOK_LABELS = [THIN, NORMAL, DEEP];
  const BOOK = [[0.6, 0.3, 0.1], [0.1, 0.7, 0.2], [0.1, 0.3, 0.6]];
  const BOOK_PI = [0.2, 0.5, 0.3];
  const BOOK_TABLE = matTable(BOOK, BOOK_LABELS);
  const BOOK_P2 = iterate([1, 0, 0], BOOK, 2);
  const THIN_SEQ = [0, 1, 2, 3, 4].map((n) => iterate([1, 0, 0], BOOK, n)[0]);
  const THIN_GAPS = THIN_SEQ.map((x) => x - BOOK_PI[0]);
  const BOOK_STEPS = stepsBelow(BOOK, [1, 0, 0], BOOK_PI, 0.01);
  const STICKY_STEPS = stepsBelow(sticky(BOOK, 0.5), [1, 0, 0], BOOK_PI, 0.01);
  const SPA = [[0.9, 0.1], [0.2, 0.8]];
  const SPB = [[0.7, 0.3], [0.6, 0.4]];
  const SPA_L2 = SPA[0][0] + SPA[1][1] - 1;
  const SPB_L2 = SPB[0][0] + SPB[1][1] - 1;

  // Share "thin" over the minutes for the plain book and a stickier one, starting thin.
  function stickyWidget(el) {
    const N = 45;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Trägheit s', 'Stickiness s'), min: 0, max: 0.8, step: 0.1, value: 0, format: (v) => num(v, 1), onInput: draw });
    el.append(s.el, box, SL.ui.legend([
      { cls: 'c-muted', label: L('ohne Trägheit (s = 0)', 'without stickiness (s = 0)') },
      { cls: 'c-emp', label: L('mit Trägheit s', 'with stickiness s') },
      { cls: 'c-theory', label: L('Fixwert 0,2 (gestrichelt)', 'fixed value 0.2 (dashed)') }
    ]), out);
    function series(P) {
      const pts = [];
      let p = [1, 0, 0];
      for (let n = 0; n <= N; n += 1) {
        pts.push([n, p[0]]);
        p = mulVec(p, P);
      }
      return pts;
    }
    const base = series(BOOK);
    function draw(v) {
      const sv = Math.round(v * 10) / 10;
      const P = sticky(BOOK, sv);
      const fix = fixedVector(P);
      clear(box);
      SL.Chart(box, { x: [0, N], y: [0, 1.03], height: 190, integerX: true, xLabel: L('Minute n (Start: dünn)', 'minute n (start: thin)'), yLabel: L('Anteil dünn', 'share thin'), yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1], yFormat: (y) => num(y, 1) })
        .hline(fix[0], { cls: 'c-theory' })
        .line(base, { cls: 'c-muted' })
        .line(series(P), { cls: 'c-emp' });
      out.textContent = L('Fixvektor bei s = ' + num(sv, 1) + ': ' + vecText(fix, 3) + '; Minuten, bis alle Einträge weniger als 0,01 vom Fixvektor entfernt sind: ' + stepsBelow(P, [1, 0, 0], fix, 0.01) + ' (ohne Trägheit: ' + BOOK_STEPS + ')',
        'Fixed vector at s = ' + num(sv, 1) + ': ' + vecText(fix, 3) + '; minutes until every entry is within 0.01 of the fixed vector: ' + stepsBelow(P, [1, 0, 0], fix, 0.01) + ' (without stickiness: ' + BOOK_STEPS + ')');
    }
    draw(0);
  }

  SL.registerCardLesson({
    id: 'wz8-ausblick',
    area: AREA,
    level: 8,
    order: 5,
    title: L('Ausblick: Markov-Ketten', 'Outlook: Markov chains'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Orderbuch wird jede Minute als <strong>dünn</strong>, <strong>normal</strong> oder <strong>tief</strong> eingestuft – je nachdem, wie viel Volumen nahe am Mittelkurs liegt. Ein einfaches Modell für den Wechsel:</p>',
          '<p>Every minute an order book is classed as <strong>thin</strong>, <strong>normal</strong> or <strong>deep</strong> – depending on how much volume sits near the mid-price. A simple model of the changes:</p>') +
          BOOK_TABLE +
          L('<p>Gerade ist das Buch dünn. Spielt das für die Lage in einer halben Stunde noch eine Rolle?</p>', '<p>Right now the book is thin. Does that still matter for the situation half an hour from now?</p>'),
        options: [
          { value: 'strong', label: L('Ja, stark – dünne Bücher bleiben dünn', 'Yes, a lot – thin books stay thin'), why: L('Dünn bleibt es nur mit 0,6 pro Minute. Über 30 Minuten verliert sich das.', 'It stays thin with only 0.6 per minute. Over 30 minutes that wears off.') },
          { value: 'barely', label: L('Kaum noch', 'Hardly at all'), why: L('Gutes Gespür – diese Lektion zeigt, wie schnell die Kette ihren Start vergisst.', 'Good instinct – this lesson shows how fast the chain forgets its start.') },
          { value: 'deep', label: L('Dann ist es sicher tief', 'By then it is certainly deep'), why: L('Sicher ist hier nichts: Jeder Zustand kommt immer wieder vor.', 'Nothing is certain here: every state keeps coming back.') }
        ],
        explain: L('Wir untersuchen das mit den Werkzeugen dieses Levels.', 'Let’s investigate with the tools of this level.')
      },
      {
        type: 'number',
        body: L('<p>Das Buch ist jetzt dünn. Wie wahrscheinlich ist es in der nächsten Minute <strong>tief</strong>?</p>', '<p>The book is thin now. How likely is it to be <strong>deep</strong> in the next minute?</p>') + BOOK_TABLE,
        answer: BOOK[0][2],
        hint: L('Zeile „dünn“, Spalte „tief“.', 'Row “thin”, column “deep”.'),
        mistakes: [
          { value: BOOK[0][0], message: L('0,6 ist die Chance, dünn zu bleiben.', '0.6 is the chance of staying thin.') },
          { value: BOOK[0][1], message: L('0,3 führt nach „normal“.', '0.3 leads to “normal”.') }
        ],
        explain: L(T`<p>Zeile „dünn“, Spalte „tief“: \(${tex(BOOK[0][2])}\). Die ganze Zeile ist die Verteilung nach einer Minute: \(p_1 = ${vecTex(BOOK[0])}\).</p>`,
          T`<p>Row “thin”, column “deep”: \(${tex(BOOK[0][2])}\). The whole row is the distribution after one minute: \(p_1 = ${vecTex(BOOK[0])}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und nach zwei Minuten: Wie wahrscheinlich ist das Buch dann wieder <strong>dünn</strong>? Es ist \(p_1 = ${vecTex(BOOK[0])}\).</p>`, T`<p>And after two minutes: how likely is the book to be <strong>thin</strong> again? We have \(p_1 = ${vecTex(BOOK[0])}\).</p>`) + BOOK_TABLE,
        answer: BOOK_P2[0],
        mistakes: [
          { value: BOOK[0][0] * BOOK[0][0], message: L('Das ist nur der Weg dünn → dünn → dünn. Auch aus „normal“ und „tief“ wird es wieder dünn.', 'That is only the path thin → thin → thin. It can also turn thin again from “normal” and “deep”.') },
          { value: BOOK[0][0], message: L('Das ist nach einer Minute.', 'That is after one minute.') }
        ],
        scaffold: {
          body: L('<p>Über welche Zustände kann der Weg „dünn → ? → dünn“ führen?</p>', '<p>Via which states can the path “thin → ? → thin” go?</p>'),
          options: [
            { value: 'all', label: L('über dünn, normal oder tief', 'via thin, normal or deep') },
            { value: 'thin', label: L('nur über dünn', 'only via thin'), why: L('Auch aus „normal“ und „tief“ wird es wieder dünn, jeweils mit 0,1.', 'From “normal” and “deep” it also turns thin, each with 0.1.') }
          ],
          answer: 'all',
          explain: L('Drei Wege, jeder mit seinem Produkt – wie bei p₁ mal der ersten Spalte.', 'Three paths, each with its own product – just like p₁ times the first column.')
        },
        explain: L(T`<p>\(${tex(0.6)} \cdot ${tex(0.6)} + ${tex(0.3)} \cdot ${tex(0.1)} + ${tex(0.1)} \cdot ${tex(0.1)} = ${tex(0.36)} + ${tex(0.03)} + ${tex(0.01)} = ${tex(BOOK_P2[0])}\): \(p_1\) mal die erste Spalte von \(P\).</p>`,
          T`<p>\(${tex(0.6)} \cdot ${tex(0.6)} + ${tex(0.3)} \cdot ${tex(0.1)} + ${tex(0.1)} \cdot ${tex(0.1)} = ${tex(0.36)} + ${tex(0.03)} + ${tex(0.01)} = ${tex(BOOK_P2[0])}\): \(p_1\) times the first column of \(P\).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Rechne weiter: Jeder Klick ist eine Minute. Mach mindestens 8 Schritte und beobachte die drei Anteile – gern auch mit dem Start „tief“.</p>', '<p>Keep going: every click is one minute. Take at least 8 steps and watch the three shares – with the start “deep” too, if you like.</p>'),
        widget: (el, api) => iterateWidget(el, api, { P: BOOK, labels: BOOK_LABELS, starts: [{ label: THIN, p: [1, 0, 0] }, { label: DEEP, p: [0, 0, 1] }], target: 8, sim: true }),
        explain: L('Alle drei Anteile pendeln sich ein – von beiden Starts aus bei denselben Werten.', 'All three shares settle – at the same values from both starts.')
      },
      {
        type: 'choice',
        given: givenTable(
          L(T`Berechnete Verteilungen nach \(n\) Minuten in der Reihenfolge dünn, normal, tief, gerundet:`,
            T`Computed distributions after \(n\) minutes in the order thin, normal, deep, rounded:`),
          [T`\(n\)`, L('Start dünn', 'Start thin'), L('Start tief', 'Start deep')],
          [1, 4, 8].map((n) => [String(n)].concat([[1, 0, 0], [0, 0, 1]].map((p) => T`\(${vecTex(iterate(p, BOOK, n), 4)}\)`)))),
        body: L('<p>Wo pendeln sich die Anteile (dünn, normal, tief) ein?</p>', '<p>Where do the shares (thin, normal, deep) settle?</p>'),
        options: [
          { value: 'pi', label: T`\(\approx ${vecTex(BOOK_PI)}\)` },
          { value: 'row', label: T`\(${vecTex(BOOK[0])}\)`, why: L('Das ist die Zeile „dünn“ – nur der erste Schritt.', 'That is the “thin” row – only the first step.') },
          { value: 'equal', label: T`\(${THIRDS}\)`, why: L('„Normal“ kommt deutlich häufiger vor als „dünn“ – schau auf die Kurven.', '“Normal” occurs much more often than “thin” – look at the curves.') }
        ],
        answer: 'pi',
        explain: L('<p>Etwa 20 % dünn, 50 % normal, 30 % tief. Ob das genau der Fixvektor ist, rechnest du jetzt nach.</p>', '<p>About 20% thin, 50% normal, 30% deep. Whether that is exactly the fixed vector, you will check now.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Die erste Spalte von \(P\) ist \(${vecTex(BOOK.map((r) => r[0]))}\). Der erste Eintrag von \(\pi P = \pi\) lautet also</p>\[${tex(0.6)}\,\pi_1 + ${tex(0.1)}\,\pi_2 + ${tex(0.1)}\,\pi_3 = \pi_1.\]<p>Nutze \(\pi_2 + \pi_3 = 1 - \pi_1\). Wie groß ist \(\pi_1\), der Anteil „dünn“?</p>`,
          T`<p>The first column of \(P\) is \(${vecTex(BOOK.map((r) => r[0]))}\). So the first entry of \(\pi P = \pi\) reads</p>\[${tex(0.6)}\,\pi_1 + ${tex(0.1)}\,\pi_2 + ${tex(0.1)}\,\pi_3 = \pi_1.\]<p>Use \(\pi_2 + \pi_3 = 1 - \pi_1\). What is \(\pi_1\), the share “thin”?</p>`),
        answer: 0.1 / (1 - 0.6 + 0.1),
        mistakes: [
          { value: 0.1 / (1 - 0.6), message: L('Beim Ausmultiplizieren von 0,1 · (1 − π₁) entsteht auch −0,1π₁.', 'Multiplying out 0.1 · (1 − π₁) also gives −0.1π₁.') },
          { value: 1 / 3, message: L('Gleich verteilt ist das Buch nicht – rechne mit der Gleichung.', 'The book is not evenly spread – use the equation.') }
        ],
        explain: L(T`<p>\(${tex(0.6)}\,\pi_1 + ${tex(0.1)}\,(1 - \pi_1) = \pi_1 \Rightarrow ${tex(0.1)} = ${tex(0.5)}\,\pi_1 \Rightarrow \pi_1 = ${tex(BOOK_PI[0])}\). Mit der zweiten Spalte \(${vecTex(BOOK.map((r) => r[1]))}\) geht es genauso: \(\pi_2 = ${tex(BOOK_PI[1])}\), also \(\pi_3 = ${tex(BOOK_PI[2])}\). Die Iteration lag richtig.</p>`,
          T`<p>\(${tex(0.6)}\,\pi_1 + ${tex(0.1)}\,(1 - \pi_1) = \pi_1 \Rightarrow ${tex(0.1)} = ${tex(0.5)}\,\pi_1 \Rightarrow \pi_1 = ${tex(BOOK_PI[0])}\). The second column \(${vecTex(BOOK.map((r) => r[1]))}\) works the same way: \(\pi_2 = ${tex(BOOK_PI[1])}\), so \(\pi_3 = ${tex(BOOK_PI[2])}\). The iteration was right.</p>`)
      },
      {
        type: 'number',
        given: L(T`Orderbuch-Modell mit den Zuständen dünn, normal, tief (ein Schritt pro Minute) und dem Fixvektor \(\pi = ${vecTex(BOOK_PI)}\).`,
          T`Order-book model with the states thin, normal, deep (one step per minute) and the fixed vector \(\pi = ${vecTex(BOOK_PI)}\).`),
        body: L('<p>Ein Fixvektor sagt auch, welchen Anteil der <strong>Zeit</strong> die Kette auf lange Sicht in jedem Zustand verbringt. Die Kette läuft schon lange und hat ihren Start vergessen. Ein Handelstag hat 480 Minuten. In wie vielen davon ist das Buch im Mittel dünn?</p>',
          '<p>A fixed vector also tells you what share of the <strong>time</strong> the chain spends in each state in the long run. The chain has been running for a long time and has forgotten its start. A trading day has 480 minutes. In how many of them is the book thin on average?</p>'),
        answer: 480 * BOOK_PI[0],
        tol: { abs: 0.5 },
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: BOOK_PI[0], message: L('Das ist der Anteil. Gefragt sind Minuten.', 'That is the share. The question asks for minutes.') },
          { value: 480 * BOOK_PI[1], message: L('So oft ist das Buch normal.', 'That is how often the book is normal.') },
          { value: 160, message: L('Ein Drittel? Die drei Zustände sind nicht gleich häufig.', 'A third? The three states are not equally frequent.') }
        ],
        explain: L(T`<p>\(480 \cdot ${tex(BOOK_PI[0])} = ${tex(480 * BOOK_PI[0])}\) Minuten – im Mittel; an einzelnen Tagen schwankt die Zahl. Für einen Market Maker heißt das: An einem typischen Tag ist das Buch gut anderthalb Stunden dünn – dann lohnen sich breitere Quotes, weil jede Order den Preis stärker bewegt.</p>`,
          T`<p>\(480 \cdot ${tex(BOOK_PI[0])} = ${tex(480 * BOOK_PI[0])}\) minutes – on average; on any single day the number varies. For a market maker this means: on a typical day the book is thin for a good hour and a half – that is when wider quotes pay off, because every order moves the price more.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie schnell vergisst die Kette ihren Start? Startet das Buch dünn, ist der Anteil „dünn“ ' + seqText(THIN_SEQ, 3) + '; … Der Abstand zu 0,2 ist also ' + seqText(THIN_GAPS, 3) + '; …</p><p>Nach wie vielen Minuten ist der Abstand zum ersten Mal kleiner als 0,01?</p>',
          '<p>How fast does the chain forget its start? If the book starts thin, the share “thin” is ' + seqText(THIN_SEQ, 3) + ', … So the gap to 0.2 is ' + seqText(THIN_GAPS, 3) + ', …</p><p>After how many minutes is the gap smaller than 0.01 for the first time?</p>'),
        answer: BOOK_STEPS,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: BOOK_STEPS - 1, message: L('Nach 6 Minuten ist er 0,0125 – noch nicht unter 0,01.', 'After 6 minutes it is 0.0125 – not yet below 0.01.') },
          { value: 80, message: L('0,8 : 0,01 = 80 gälte, wenn der Abstand jede Minute um 0,01 schrumpfte. Er halbiert sich aber.', '0.8 ÷ 0.01 = 80 would apply if the gap shrank by 0.01 each minute. But it halves.') }
        ],
        scaffold: {
          body: L('<p>Um welchen Faktor schrumpft der Abstand pro Minute?</p>', '<p>By which factor does the gap shrink per minute?</p>'),
          options: [{ value: 'a', label: num(0.5) }, { value: 'b', label: num(0.4), why: L('0,4 ist ein Abstand, kein Faktor: 0,4 : 0,8 = 0,5.', '0.4 is a gap, not a factor: 0.4 ÷ 0.8 = 0.5.') }, { value: 'c', label: num(0.2), why: L('0,2 ist der Fixwert. Teile zwei aufeinanderfolgende Abstände.', '0.2 is the fixed value. Divide two consecutive gaps.') }],
          answer: 'a',
          explain: L('Jede Minute halbiert er sich: 0,8 → 0,4 → 0,2 → … Halbiere weiter, bis er unter 0,01 liegt.', 'It halves every minute: 0.8 → 0.4 → 0.2 → … Keep halving until it is below 0.01.')
        },
        explain: L(T`<p>\(${tex(0.05)} \to ${tex(0.025)} \to ${tex(0.0125)} \to ${tex(0.00625, 5)}\): nach ${BOOK_STEPS} Minuten. Der Faktor \(${tex(0.5)}\) ist der zweitgrößte Eigenwert von \(P\) (der größte ist 1, der dritte \(${tex(0.4)}\)). Er bestimmt, wie schnell die Kette ihren Start vergisst.</p>`,
          T`<p>\(${tex(0.05)} \to ${tex(0.025)} \to ${tex(0.0125)} \to ${tex(0.00625, 5)}\): after ${BOOK_STEPS} minutes. The factor \(${tex(0.5)}\) is the second-largest eigenvalue of \(P\) (the largest is 1, the third \(${tex(0.4)}\)). It determines how fast the chain forgets its start.</p>`)
      },
      {
        type: 'choice',
        given: L(T`\(P\) ist das Orderbuch-Modell mit den Zuständen dünn, normal, tief: \(P = ${matTex(BOOK)}\).`,
          T`\(P\) is the order-book model with the states thin, normal, deep: \(P = ${matTex(BOOK)}\).`),
        body: L(T`<p>Ein trägeres Buch bleibt öfter, wo es ist: Mit Trägheit \(s\) bleibt es in jeder Minute mit Wahrscheinlichkeit \(s\) einfach im selben Zustand, sonst folgt es \(P\). Schieb den Regler. Was ändert sich?</p>`,
          T`<p>A stickier book stays where it is more often: with stickiness \(s\) it simply stays in the same state with probability \(s\) each minute, otherwise it follows \(P\). Move the slider. What changes?</p>`),
        widget: stickyWidget,
        options: [
          { value: 'slow', label: L('Der Fixvektor bleibt gleich, die Annäherung wird langsamer', 'The fixed vector stays the same, the approach gets slower') },
          { value: 'both', label: L('Der Fixvektor ändert sich, und die Annäherung wird langsamer', 'The fixed vector changes, and the approach gets slower'), why: L('Die Kurve läuft immer auf 0,2 zu, und die Anzeige zeigt stets (0,2; 0,5; 0,3): Trägheit ändert nicht, wohin die Kette läuft.', 'The curve always heads for 0.2, and the read-out always shows (0.2, 0.5, 0.3): stickiness does not change where the chain goes.') },
          { value: 'fast', label: L('Der Fixvektor bleibt gleich, die Annäherung wird schneller', 'The fixed vector stays the same, the approach gets faster'), why: L('Je träger das Buch, desto mehr Minuten braucht es – schau auf die Anzeige unter dem Bild.', 'The stickier the book, the more minutes it needs – look at the read-out below the picture.') }
        ],
        answer: 'slow',
        explain: L(T`<p>Mit \(s = ${tex(0.5)}\) schrumpft der Abstand nur noch um den Faktor \(${tex(0.5 + 0.5 * 0.5)}\) pro Minute: ${STICKY_STEPS} statt ${BOOK_STEPS} Minuten bis unter 0,01. In unseren Beispielen sagt der Fixvektor, <em>wohin</em> die Kette läuft – der zweitgrößte Eigenwert, <em>wie schnell</em>. Allgemein braucht das Voraussetzungen, und bei negativen Eigenwerten zählt ihr Betrag; das klärt Prozesse 5.</p>`,
          T`<p>With \(s = ${tex(0.5)}\) the gap shrinks only by the factor \(${tex(0.5 + 0.5 * 0.5)}\) per minute: ${STICKY_STEPS} instead of ${BOOK_STEPS} minutes until it is below 0.01. In our examples the fixed vector says <em>where</em> the chain goes – the second-largest eigenvalue says <em>how fast</em>. In general this needs conditions, and for negative eigenvalues their absolute value counts; Processes 5 sorts this out.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Das Modell sagt die nächste Minute allein aus dem aktuellen Zustand voraus. Was lässt es dabei außer Acht?</p>', '<p>The model predicts the next minute from the current state alone. What does it leave out?</p>'),
        options: [
          { value: 'past', label: L('Wie das Buch in den Minuten davor aussah', 'What the book looked like in the minutes before') },
          { value: 'now', label: L('Den aktuellen Zustand', 'The current state'), why: L('Den nutzt es gerade: Er wählt die Zeile von P.', 'That is exactly what it uses: it picks the row of P.') },
          { value: 'probs', label: L('Die Übergangswahrscheinlichkeiten', 'The transition probabilities'), why: L('Die stehen in P – ohne sie gäbe es kein Modell.', 'They are in P – without them there would be no model.') }
        ],
        answer: 'past',
        explain: L(T`<p>Nur die Gegenwart zählt, nicht der Weg dorthin: Das ist die <strong>Markov-Eigenschaft</strong>. Eine solche Folge von Zuständen heißt <strong>Markov-Kette</strong>, \(P\) ihre <strong>Übergangsmatrix</strong> – das Thema von Prozesse 4 und 5. Ob echte Orderbücher so vergesslich sind, muss man an Daten prüfen.</p>`,
          T`<p>Only the present counts, not the path that led there: this is the <strong>Markov property</strong>. Such a sequence of states is called a <strong>Markov chain</strong>, and \(P\) its <strong>transition matrix</strong> – the topic of Processes 4 and 5. Whether real order books are this forgetful has to be checked against data.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Modell für den Spread (eng, weit):</p>\[P = ${matTex(SPA)}.\]<p>Die Kette läuft schon lange. In wie vielen von 600 Minuten ist der Spread im Mittel <strong>weit</strong>?</p>`, T`<p>A model for the spread (narrow, wide):</p>\[P = ${matTex(SPA)}.\]<p>The chain has been running for a long time. In how many of 600 minutes is the spread <strong>wide</strong> on average?</p>`),
        answer: 600 * pi2(0.1, 0.2)[1],
        tol: { abs: 0.5 },
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: 600 * pi2(0.1, 0.2)[0], message: L('So oft ist der Spread eng.', 'That is how often the spread is narrow.') },
          { value: 300, message: L('Halbe-halbe gälte nur bei gleichen Übergängen.', 'Half and half would need equal transitions.') },
          { value: 60, message: L('600 · 0,1 nutzt eine Übergangswahrscheinlichkeit, keinen Anteil auf lange Sicht.', '600 · 0.1 uses a transition probability, not a long-run share.') }
        ],
        explain: L(T`<p>\(${tex(0.1)}\,\pi_1 = ${tex(0.2)}\,\pi_2 \Rightarrow \pi_1 = 2\pi_2 \Rightarrow \pi_2 = \tfrac13\). \(600 \cdot \tfrac13 = ${tex(600 * pi2(0.1, 0.2)[1])}\) Minuten im Mittel.</p>`,
          T`<p>\(${tex(0.1)}\,\pi_1 = ${tex(0.2)}\,\pi_2 \Rightarrow \pi_1 = 2\pi_2 \Rightarrow \pi_2 = \tfrac13\). \(600 \cdot \tfrac13 = ${tex(600 * pi2(0.1, 0.2)[1])}\) minutes on average.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Zwei Spread-Modelle mit demselben Fixvektor \(${vecTex([T`\tfrac23`, T`\tfrac13`])}\):</p>\[A = ${matTex(SPA)}, \qquad B = ${matTex(SPB)}.\]<p>Welches vergisst seinen Start schneller?</p>`,
          T`<p>Two spread models with the same fixed vector \(${vecTex([T`\tfrac23`, T`\tfrac13`])}\):</p>\[A = ${matTex(SPA)}, \qquad B = ${matTex(SPB)}.\]<p>Which one forgets its start faster?</p>`),
        options: [
          { value: 'A', label: L('Modell A', 'Model A'), why: L('A: 0,9 + 0,8 − 1 = 0,7 – der Abstand schrumpft nur um 30 % pro Minute.', 'A: 0.9 + 0.8 − 1 = 0.7 – the gap shrinks by only 30% per minute.') },
          { value: 'B', label: L('Modell B', 'Model B') },
          { value: 'same', label: L('Beide gleich schnell – gleicher Fixvektor', 'Both equally fast – same fixed vector'), why: L('Der Fixvektor sagt nur, wohin eine Kette läuft. Das Tempo steckt im zweiten Eigenwert: 0,7 gegen 0,1.', 'The fixed vector only says where a chain goes. The speed is in the second eigenvalue: 0.7 versus 0.1.') }
        ],
        answer: 'B',
        explain: L(T`<p>B: \(${tex(0.7)} + ${tex(0.4)} - 1 = ${tex(SPB_L2)}\) – der Abstand schrumpft jede Minute auf ein Zehntel. A: \(${tex(0.9)} + ${tex(0.8)} - 1 = ${tex(SPA_L2)}\). Gleiches Ziel, sehr verschiedenes Tempo. Wie lange eine Kette braucht, um ihren Start zu vergessen, wird in Prozesse 5 wichtig.</p>`,
          T`<p>B: \(${tex(0.7)} + ${tex(0.4)} - 1 = ${tex(SPB_L2)}\) – the gap shrinks to a tenth every minute. A: \(${tex(0.9)} + ${tex(0.8)} - 1 = ${tex(SPA_L2)}\). Same destination, very different speed. How long a chain needs to forget its start becomes important in Processes 5.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const tenth = (rng, lo, hi) => rng.int(lo, hi) / 10;
  // A two-state chain from random tenths, never with equal rows (a + b = 1): such a chain forgets its start at once.
  function randomChain2(rng) {
    let a;
    let b;
    do {
      a = tenth(rng, 1, 9);
      b = tenth(rng, 1, 9);
    } while (Math.abs(1 - a - b) < 1e-9);
    return [a, b];
  }
  // The given value would be accepted as the answer.
  const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));
  // Two-state contexts: description, state names and the time unit.
  const CONTEXTS2 = [
    { text: L('Ein Markt ist in jeder Minute ruhig oder hektisch.', 'Each minute a market is calm or hectic.'), s: [CALM, HECTIC], unit: L('Minuten', 'minutes') },
    { text: L('Der Spread einer Aktie ist in jeder Sekunde eng oder weit.', 'Each second the spread of a share is narrow or wide.'), s: [L('eng', 'narrow'), L('weit', 'wide')], unit: L('Sekunden', 'seconds') },
    { text: L('Das Wetter ist an jedem Tag sonnig oder regnerisch.', 'Each day the weather is sunny or rainy.'), s: [L('sonnig', 'sunny'), L('regnerisch', 'rainy')], unit: L('Tagen', 'days') },
    { text: L('Deine Limit-Order steht in jeder Sekunde vorn oder dahinter.', 'Each second your limit order is at the top or behind.'), s: [L('vorn', 'at the top'), L('dahinter', 'behind')], unit: L('Sekunden', 'seconds') }
  ];
  // Pairs (a, b) whose fixed vector has short decimals.
  const NICE2 = [[0.1, 0.3], [0.3, 0.1], [0.1, 0.4], [0.4, 0.1], [0.2, 0.3], [0.3, 0.2], [0.3, 0.5], [0.5, 0.3], [0.2, 0.6], [0.6, 0.2]];

  function chainIntro(ctx, P) {
    return L(T`<p>${ctx.text} Übergangsmatrix (Reihenfolge: ${ctx.s[0]}, ${ctx.s[1]}):</p>\[P = ${matTex(P)}.\]`,
      T`<p>${ctx.text} Transition matrix (order: ${ctx.s[0]}, ${ctx.s[1]}):</p>\[P = ${matTex(P)}.\]`);
  }

  // Difficulty 1: one step p0 -> p0 P.
  function oneStepTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    let P, p0, j, answer;
    do { // drawn again when the step leaves the asked entry of p0 unchanged
      P = chain2(...randomChain2(rng));
      p0 = rng.pick([[1, 0], [0, 1], [0.5, 0.5], [0.2, 0.8], [0.6, 0.4], [0.3, 0.7]]);
      j = rng.int(0, 1);
      answer = p0[0] * P[0][j] + p0[1] * P[1][j];
    } while (repeats(answer, p0.filter((x) => x > 0 && x < 1)));
    return {
      prompt: chainIntro(ctx, P) + L(T`<p>Startverteilung: \(p_0 = ${vecTex(p0)}\). Wie wahrscheinlich ist nach einem Schritt der Zustand „${ctx.s[j]}“?</p>`,
        T`<p>Starting distribution: \(p_0 = ${vecTex(p0)}\). How likely is the state “${ctx.s[j]}” after one step?</p>`),
      answer,
      hints: [L(T`\(p_1 = p_0 P\): Multipliziere \(p_0\) mit der Spalte „${ctx.s[j]}“ von \(P\).`, T`\(p_1 = p_0 P\): multiply \(p_0\) by the “${ctx.s[j]}” column of \(P\).`)],
      solution: T`\(${tex(p0[0])} \cdot ${tex(P[0][j])} + ${tex(p0[1])} \cdot ${tex(P[1][j])} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, [
        { value: p0[0] * P[j][0] + p0[1] * P[j][1], message: L('Du hast mit einer Zeile statt mit einer Spalte von P multipliziert.', 'You multiplied by a row of P instead of a column.') }
      ])
    };
  }

  // Difficulty 1: which candidate is the fixed vector?
  function fixedChoiceTask(rng) {
    const [a, b] = rng.pick(NICE2);
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const seen = new Set();
    const cands = [{ v: pi, ok: true }, { v: [pi[1], pi[0]] }, { v: P[0].slice() }, { v: [0.5, 0.5] }].filter((c) => {
      const key = c.v.map((x) => x.toFixed(4)).join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const chosen = rng.shuffle([cands[0]].concat(rng.shuffle(cands.slice(1)).slice(0, 2)));
    const options = chosen.map((c, i) => (c.ok
      ? { value: 'fix', label: T`\(${vecTex(c.v, 3)}\)` }
      : { value: 'x' + i, label: T`\(${vecTex(c.v, 3)}\)`, why: T`\(${vecTex(c.v, 3)}\, P = ${vecTex(mulVec(c.v, P), 3)}\)` + L(' – nicht derselbe Vektor.', ' – not the same vector.') }));
    return {
      type: 'choice',
      prompt: L(T`<p>Welcher dieser Vektoren ist ein Fixvektor von</p>\[P = ${matTex(P)}\;?\]`, T`<p>Which of these vectors is a fixed vector of</p>\[P = ${matTex(P)}\;?\]`),
      options,
      answer: 'fix',
      hints: [L('Multipliziere jeden Kandidaten mit P. Ein Fixvektor bleibt unverändert.', 'Multiply each candidate by P. A fixed vector stays unchanged.')],
      solution: T`\(${vecTex(pi, 3)}\, P = ${vecTex(mulVec(pi, P), 3)}\)` + L(' – unverändert. Mit ', ' – unchanged. With ') +
        T`\(a = P(1 \to 2) = ${tex(a)}\), \(b = P(2 \to 1) = ${tex(b)}\): \(\pi = \left(\tfrac{b}{a+b}${SEP}\tfrac{a}{a+b}\right)\).`
    };
  }

  // Difficulty 1: a vector that is only scaled – find the factor.
  function eigenFactorTask(rng) {
    if (rng.bernoulli(0.5)) {
      let a;
      let b;
      do {
        a = tenth(rng, 1, 8);
        b = tenth(rng, 1, 8);
      } while (a + b > 0.9 + 1e-9);
      const P = chain2(a, b);
      const answer = round2(P[0][0] - P[1][0]);
      return {
        prompt: L(T`<p>Berechne \(${vecTex([1, -1])} P\) für</p>\[P = ${matTex(P)}.\]<p>Mit welchem Faktor wird \(${vecTex([1, -1])}\) gestreckt?</p>`, T`<p>Work out \(${vecTex([1, -1])} P\) for</p>\[P = ${matTex(P)}.\]<p>By which factor is \(${vecTex([1, -1])}\) scaled?</p>`),
        answer,
        percentHint: false,
        hints: [L(T`Erster Eintrag: \(1 \cdot ${tex(P[0][0])} + (-1) \cdot ${tex(P[1][0])}\).`, T`First entry: \(1 \cdot ${tex(P[0][0])} + (-1) \cdot ${tex(P[1][0])}\).`)],
        solution: T`\(${vecTex([1, -1])} P = ${vecTex([answer, -answer])} = ${tex(answer)} \cdot ${vecTex([1, -1])}\). ` + L('Eigenwert ', 'Eigenvalue ') + T`\(${tex(answer)}\) = ${L('Summe der Diagonaleinträge minus 1', 'sum of the diagonal entries minus 1')}.`,
        mistakes: mistakesFor(answer, [
          { value: P[0][0] + P[1][0], message: L('Achte auf das Minus beim zweiten Eintrag von (1; −1).', 'Mind the minus in the second entry of (1, −1).') },
          { value: 1, message: L('Der Eigenwert 1 gehört zum Fixvektor, nicht zu (1; −1).', 'The eigenvalue 1 belongs to the fixed vector, not to (1, −1).') }
        ])
      };
    }
    const lam = rng.int(3, 9);
    const x = rng.int(1, lam - 1);
    const y = rng.int(0, lam);
    const M = [[x, y], [lam - x, lam - y]];
    return {
      prompt: L(T`<p>Berechne \(${vecTex([1, 1])} M\) für</p>\[M = ${matTex(M)}.\]<p>Mit welchem Faktor wird \(${vecTex([1, 1])}\) gestreckt?</p>`, T`<p>Work out \(${vecTex([1, 1])} M\) for</p>\[M = ${matTex(M)}.\]<p>By which factor is \(${vecTex([1, 1])}\) scaled?</p>`),
      answer: lam,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Jeder Eintrag von (1; 1)M ist eine Spaltensumme von M.', 'Each entry of (1, 1)M is a column sum of M.')],
      solution: T`\(${vecTex([1, 1])} M = ${vecTex([lam, lam])} = ${lam} \cdot ${vecTex([1, 1])}\). ` + L('Eigenwert ', 'Eigenvalue ') + T`\(${lam}\).`,
      mistakes: mistakesFor(lam, [
        { value: x + y, message: L('Das ist die erste Zeilensumme. (1; 1)M addiert die Spalten.', 'That is the first row sum. (1, 1)M adds up the columns.') },
        { value: 2 * lam, message: L('Das ist die Summe beider Einträge von (1; 1)M. Gesucht ist der Faktor.', 'That is the sum of both entries of (1, 1)M. You need the factor.') }
      ])
    };
  }

  // Difficulty 2: two steps, an entry of P².
  function twoStepTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    const P = chain2(...randomChain2(rng));
    const i = rng.int(0, 1);
    const j = rng.int(0, 1);
    const answer = mulMat(P, P)[i][j];
    return {
      prompt: chainIntro(ctx, P) + L(`<p>Die Kette startet sicher in „${ctx.s[i]}“. Wie wahrscheinlich ist sie nach <strong>zwei</strong> Schritten in „${ctx.s[j]}“?</p>`,
        `<p>The chain starts in “${ctx.s[i]}” for sure. How likely is it to be in “${ctx.s[j]}” after <strong>two</strong> steps?</p>`),
      answer,
      hints: [L(`Zwei Wege: über „${ctx.s[0]}“ oder über „${ctx.s[1]}“. Multipliziere entlang jedes Wegs und addiere.`, `Two paths: via “${ctx.s[0]}” or via “${ctx.s[1]}”. Multiply along each path and add.`)],
      solution: T`\((P^2)_{${i + 1}${j + 1}} = ${tex(P[i][0])} \cdot ${tex(P[0][j])} + ${tex(P[i][1])} \cdot ${tex(P[1][j])} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, [
        { value: P[i][j] * P[i][j], message: L('Eine Matrixpotenz quadriert nicht die einzelnen Einträge – summiere über die Zwischenzustände.', 'A matrix power does not square the single entries – sum over the intermediate states.') },
        { value: P[i][j], message: L('Das ist nach einem Schritt.', 'That is after one step.') },
        { value: P[i][i] * P[i][j], message: L('Das ist nur einer der beiden Wege.', 'That is only one of the two paths.') }
      ])
    };
  }

  // Difficulty 2: one entry of the fixed vector of a two-state chain.
  function fixed2Task(rng) {
    const ctx = rng.pick(CONTEXTS2);
    let a, b;
    do { [a, b] = randomChain2(rng); } while (a === b); // equally sticky states would give ½ at a glance
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const j = rng.int(0, 1);
    return {
      prompt: chainIntro(ctx, P) + L(`<p>Welchen Anteil der Zeit ist die Kette auf lange Sicht im Zustand „${ctx.s[j]}“?</p>`, `<p>What share of the time does the chain spend in the state “${ctx.s[j]}” in the long run?</p>`),
      answer: pi[j],
      hints: [
        L(T`Strombilanz: \(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\).`, T`Flow balance: \(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\).`),
        L(T`Dazu \(\pi_1 + \pi_2 = 1\).`, T`Together with \(\pi_1 + \pi_2 = 1\).`)
      ],
      solution: L(T`\(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\) und \(\pi_1 + \pi_2 = 1\) ergeben \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}} \approx ${tex(pi[0])}\) und \(\pi_2 \approx ${tex(pi[1])}\).`,
        T`\(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\) and \(\pi_1 + \pi_2 = 1\) give \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}} \approx ${tex(pi[0])}\) and \(\pi_2 \approx ${tex(pi[1])}\).`),
      mistakes: mistakesFor(pi[j], [
        { value: pi[1 - j], message: L('Das ist der Anteil des anderen Zustands.', 'That is the share of the other state.') },
        { value: j === 0 ? b : a, message: L('Das ist eine Übergangswahrscheinlichkeit, kein Anteil auf lange Sicht.', 'That is a transition probability, not a long-run share.') }
      ])
    };
  }

  // Difficulty 2: long-run count of time steps in one state.
  function longRunTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    const [a, b] = rng.pick(NICE2);
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const N = rng.pick([200, 400, 600, 800, 1000]);
    const j = rng.int(0, 1);
    const answer = N * pi[j];
    return {
      prompt: chainIntro(ctx, P) + L(`<p>In wie vielen von ${N} ${ctx.unit} ist die Kette auf lange Sicht im Zustand „${ctx.s[j]}“?</p>`, `<p>In how many of ${N} ${ctx.unit} is the chain in the state “${ctx.s[j]}” in the long run?</p>`),
      answer,
      tol: { abs: 0.5 },
      percentHint: false,
      hints: [L('Berechne zuerst den Fixvektor, dann multipliziere seinen Eintrag mit ' + N + '.', 'First work out the fixed vector, then multiply its entry by ' + N + '.')],
      solution: T`\(\pi = \left(\tfrac{${tex(b)}}{${tex(a + b)}}${SEP}\tfrac{${tex(a)}}{${tex(a + b)}}\right) = ${vecTex(pi, 4)}\); \(${N} \cdot ${tex(pi[j], 4)} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, [
        { value: N * pi[1 - j], message: L('Das ist die Zeit im anderen Zustand.', 'That is the time in the other state.') },
        { value: pi[j], message: L('Das ist der Anteil. Gefragt ist eine Anzahl.', 'That is the share. The question asks for a count.') },
        { value: N / 2, message: L('Halbe-halbe gälte nur bei gleichen Übergängen.', 'Half and half would need equal transitions.') }
      ])
    };
  }

  // Difficulty 2: the gap to the fixed vector after n steps.
  function gapTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    let a, b, pi, lam, g0, n, answer;
    do { // drawn again when the gap happens to equal an entry of the fixed vector
      [a, b] = rng.pick([[0.1, 0.1], [0.1, 0.3], [0.3, 0.1], [0.2, 0.2], [0.1, 0.4], [0.4, 0.1], [0.2, 0.3], [0.3, 0.2]]);
      pi = pi2(a, b);
      lam = round2(1 - a - b);
      g0 = 1 - pi[0];
      n = rng.int(2, 3);
      answer = g0 * Math.pow(lam, n);
    } while (repeats(answer, pi));
    const P = chain2(a, b);
    return {
      prompt: chainIntro(ctx, P) + L(T`<p>Der Fixvektor ist \(\pi = ${vecTex(pi, 3)}\). Start: sicher „${ctx.s[0]}“, \(p_0 = ${vecTex([1, 0])}\). Wie weit liegt der erste Eintrag von \(p_${n}\) über \(${tex(pi[0], 3)}\)?</p>`,
        T`<p>The fixed vector is \(\pi = ${vecTex(pi, 3)}\). Start: certainly “${ctx.s[0]}”, \(p_0 = ${vecTex([1, 0])}\). How far above \(${tex(pi[0], 3)}\) is the first entry of \(p_${n}\)?</p>`),
      answer,
      hints: [
        L(T`Abstand am Start: \(1 - ${tex(pi[0], 3)}\).`, T`Gap at the start: \(1 - ${tex(pi[0], 3)}\).`),
        L('Pro Schritt wird der Abstand mit der Summe der Diagonaleinträge minus 1 multipliziert.', 'Each step multiplies the gap by the sum of the diagonal entries minus 1.')
      ],
      solution: L(T`Faktor \(${tex(P[0][0])} + ${tex(P[1][1])} - 1 = ${tex(lam)}\), Abstand am Start \(${tex(g0, 3)}\): \(${tex(g0, 3)} \cdot ${tex(lam)}^{${n}} \approx ${tex(answer)}\).`,
        T`Factor \(${tex(P[0][0])} + ${tex(P[1][1])} - 1 = ${tex(lam)}\), gap at the start \(${tex(g0, 3)}\): \(${tex(g0, 3)} \cdot ${tex(lam)}^{${n}} \approx ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, [
        { value: g0 * lam, message: L('Das ist der Abstand nach einem Schritt.', 'That is the gap after one step.') },
        { value: Math.pow(lam, n), message: L('Der Faktor wirkt auf den Abstand am Start, nicht auf 1.', 'The factor acts on the starting gap, not on 1.') },
        { value: iterate([1, 0], P, n)[0], message: L('Das ist der Eintrag selbst. Gefragt ist sein Abstand zum Fixwert.', 'That is the entry itself. The question asks for its gap to the fixed value.') }
      ])
    };
  }

  // Difficulty 3: three states in a row (1 <-> 2 <-> 3), fixed vector by substitution.
  const TRI = [
    [[0.8, 0.2, 0], [0.1, 0.7, 0.2], [0, 0.4, 0.6]],
    [[0.6, 0.4, 0], [0.2, 0.5, 0.3], [0, 0.3, 0.7]],
    [[0.7, 0.3, 0], [0.2, 0.3, 0.5], [0, 0.3, 0.7]],
    [[0.7, 0.3, 0], [0.4, 0.4, 0.2], [0, 0.2, 0.8]],
    [[0.5, 0.5, 0], [0.3, 0.5, 0.2], [0, 0.5, 0.5]],
    [[0.9, 0.1, 0], [0.2, 0.5, 0.3], [0, 0.3, 0.7]],
    [[0.8, 0.2, 0], [0.5, 0.2, 0.3], [0, 0.2, 0.8]],
    [[0.9, 0.1, 0], [0.2, 0.4, 0.4], [0, 0.2, 0.8]],
    [[0.8, 0.2, 0], [0.3, 0.2, 0.5], [0, 0.6, 0.4]],
    [[0.6, 0.4, 0], [0.3, 0.1, 0.6], [0, 0.8, 0.2]]
  ];
  function fixed3Task(rng) {
    const P = rng.pick(TRI);
    const k = rng.int(0, 2);
    const r2 = P[0][1] / P[1][0];
    const r3 = (r2 * P[1][2]) / P[2][1];
    const p1 = 1 / (1 + r2 + r3);
    const pi = [p1, r2 * p1, r3 * p1];
    // The typical slip: ratios turned upside down.
    const s2 = P[1][0] / P[0][1];
    const s3 = (s2 * P[2][1]) / P[1][2];
    const q1 = 1 / (1 + s2 + s3);
    const flipped = [q1, s2 * q1, s3 * q1];
    // "0.5\,π1", but just "π1" for the factor 1.
    const times = (x) => (Math.abs(x - 1) < 1e-9 ? '' : tex(x, 4) + T`\,`);
    return {
      prompt: L(T`<p>Eine Kette mit drei Zuständen:</p>\[P = ${matTex(P)}.\]<p>Wie groß ist \(\pi_${k + 1}\) im Fixvektor?</p>`, T`<p>A chain with three states:</p>\[P = ${matTex(P)}.\]<p>What is \(\pi_${k + 1}\) in the fixed vector?</p>`),
      answer: pi[k],
      hints: [
        L(T`Erste Spalte von \(\pi P = \pi\): \(\pi_2\) als Vielfaches von \(\pi_1\).`, T`First column of \(\pi P = \pi\): \(\pi_2\) as a multiple of \(\pi_1\).`),
        L(T`Dritte Spalte: \(\pi_3\) als Vielfaches von \(\pi_2\). Dann \(\pi_1 + \pi_2 + \pi_3 = 1\).`, T`Third column: \(\pi_3\) as a multiple of \(\pi_2\). Then \(\pi_1 + \pi_2 + \pi_3 = 1\).`)
      ],
      solution: L(T`Erste Spalte: \(${tex(P[1][0])}\,\pi_2 = ${tex(P[0][1])}\,\pi_1\), also \(\pi_2 = ${times(r2)}\pi_1\). Dritte Spalte: \(${tex(P[2][1])}\,\pi_3 = ${tex(P[1][2])}\,\pi_2\), also \(\pi_3 = ${times(r3)}\pi_1\). Summe: \(${times(1 + r2 + r3)}\pi_1 = 1\), damit \(\pi = ${vecTex(pi, 3)}\).`,
        T`First column: \(${tex(P[1][0])}\,\pi_2 = ${tex(P[0][1])}\,\pi_1\), so \(\pi_2 = ${times(r2)}\pi_1\). Third column: \(${tex(P[2][1])}\,\pi_3 = ${tex(P[1][2])}\,\pi_2\), so \(\pi_3 = ${times(r3)}\pi_1\). Sum: \(${times(1 + r2 + r3)}\pi_1 = 1\), hence \(\pi = ${vecTex(pi, 3)}\).`),
      mistakes: mistakesFor(pi[k], [
        { value: 1 / 3, message: L('Die drei Zustände sind nicht gleich häufig.', 'The three states are not equally frequent.') },
        { value: flipped[k], message: L('Die Verhältnisse sind umgedreht: Aus der ersten Spalte folgt p₂₁ · π₂ = p₁₂ · π₁.', 'The ratios are upside down: the first column gives p₂₁ · π₂ = p₁₂ · π₁.') }
      ])
    };
  }

  // Difficulty 3: work backwards from the fixed vector to a transition probability.
  function backwardsTask(rng) {
    const [a, b] = rng.pick(NICE2);
    const pi = pi2(a, b);
    const askB = rng.bernoulli(0.5);
    const given = askB ? a : b;
    const answer = askB ? b : a;
    const from = askB ? [1, 2] : [2, 1];
    const piFrom = askB ? pi[0] : pi[1];
    const piTo = askB ? pi[1] : pi[0];
    return {
      prompt: L(T`<p>Eine Kette mit zwei Zuständen hat den Fixvektor \(\pi = ${vecTex(pi, 4)}\). Von Zustand ${from[0]} geht es mit Wahrscheinlichkeit \(${tex(given)}\) nach Zustand ${from[1]}. Mit welcher Wahrscheinlichkeit geht es von Zustand ${from[1]} nach Zustand ${from[0]}?</p>`,
        T`<p>A two-state chain has the fixed vector \(\pi = ${vecTex(pi, 4)}\). From state ${from[0]} it moves to state ${from[1]} with probability \(${tex(given)}\). With which probability does it move from state ${from[1]} to state ${from[0]}?</p>`),
      answer,
      hints: [L('Im Gleichgewicht sind die Ströme in beide Richtungen gleich groß.', 'In equilibrium the flows in both directions are equal.')],
      solution: L(T`Strom von ${from[0]} nach ${from[1]}: \(${tex(piFrom, 4)} \cdot ${tex(given)} = ${tex(piFrom * given, 4)}\). Er muss gleich \(${tex(piTo, 4)} \cdot x\) sein, also \(x = ${tex(answer)}\).`,
        T`Flow from ${from[0]} to ${from[1]}: \(${tex(piFrom, 4)} \cdot ${tex(given)} = ${tex(piFrom * given, 4)}\). It must equal \(${tex(piTo, 4)} \cdot x\), so \(x = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, [
        { value: (given * piTo) / piFrom, message: L('Die Anteile sind vertauscht: Der Strom startet beim Anteil des Zustands, aus dem er kommt.', 'The shares are swapped: a flow starts from the share of the state it leaves.') },
        { value: piFrom * given, message: L('Das ist der Strom. Teile ihn noch durch den Anteil des anderen Zustands.', 'That is the flow. Now divide it by the share of the other state.') },
        { value: given, message: L('Gleiche Übergänge in beide Richtungen ergäben den Fixvektor (0,5; 0,5).', 'Equal transitions in both directions would give the fixed vector (0.5, 0.5).') }
      ])
    };
  }

  // Difficulty 3: order books whose asked-for column has equal off-diagonal entries.
  const BOOKS = [
    { P: [[0.6, 0.3, 0.1], [0.1, 0.7, 0.2], [0.1, 0.1, 0.8]], easy: [0] },
    { P: [[0.6, 0.3, 0.1], [0.1, 0.8, 0.1], [0.1, 0.2, 0.7]], easy: [0, 2] },
    { P: [[0.6, 0.3, 0.1], [0.2, 0.7, 0.1], [0.1, 0.3, 0.6]], easy: [1, 2] },
    { P: [[0.7, 0.2, 0.1], [0.1, 0.7, 0.2], [0.1, 0.2, 0.7]], easy: [0, 1] },
    { P: [[0.7, 0.2, 0.1], [0.1, 0.8, 0.1], [0.1, 0.3, 0.6]], easy: [0, 2] },
    { P: [[0.7, 0.2, 0.1], [0.2, 0.7, 0.1], [0.1, 0.2, 0.7]], easy: [1, 2] },
    { P: [[0.8, 0.1, 0.1], [0.2, 0.7, 0.1], [0.1, 0.3, 0.6]], easy: [2] },
    { P: [[0.5, 0.4, 0.1], [0.2, 0.6, 0.2], [0.1, 0.4, 0.5]], easy: [1] },
    { P: [[0.7, 0.2, 0.1], [0.1, 0.6, 0.3], [0.1, 0.1, 0.8]], easy: [0] }
  ];
  function bookTask(rng) {
    const book = rng.pick(BOOKS);
    const P = book.P;
    const k = rng.pick(book.easy);
    const c = P[(k + 1) % 3][k];
    const d = P[k][k];
    const share = c / (1 - d + c);
    const N = rng.pick([200, 400, 480, 600, 1000]);
    const answer = N * share;
    const name = BOOK_LABELS[k];
    return {
      prompt: L('<p>Ein Orderbuch-Modell (ein Schritt pro Minute):</p>', '<p>An order-book model (one step per minute):</p>') + matTable(P, BOOK_LABELS) +
        L(`<p>In wie vielen von ${N} Minuten ist das Buch auf lange Sicht <strong>${name}</strong>?</p>`, `<p>In how many of ${N} minutes is the book <strong>${name}</strong> in the long run?</p>`),
      answer,
      tol: { abs: 0.5 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [
        L(T`Nimm die Spalte „${name}“ von \(\pi P = \pi\). Ihre beiden anderen Einträge sind gleich, \(${tex(c)}\).`, T`Take the “${name}” column of \(\pi P = \pi\). Its two other entries are equal, \(${tex(c)}\).`),
        L(T`Die beiden anderen Anteile ergeben zusammen \(1 - x\), wenn \(x\) der gesuchte Anteil ist.`, T`The two other shares add up to \(1 - x\) if \(x\) is the share you want.`)
      ],
      solution: L(T`Spalte „${name}“: \(${tex(d)}\,x + ${tex(c)}\,(1 - x) = x \Rightarrow ${tex(c)} = ${tex(1 - d + c)}\,x \Rightarrow x = ${tex(share)}\). Also \(${N} \cdot ${tex(share)} = ${tex(answer)}\) Minuten.`,
        T`Column “${name}”: \(${tex(d)}\,x + ${tex(c)}\,(1 - x) = x \Rightarrow ${tex(c)} = ${tex(1 - d + c)}\,x \Rightarrow x = ${tex(share)}\). So \(${N} \cdot ${tex(share)} = ${tex(answer)}\) minutes.`),
      mistakes: mistakesFor(answer, [
        { value: N / 3, message: L('Die drei Zustände sind nicht gleich häufig.', 'The three states are not equally frequent.') },
        { value: (N * c) / (1 - d), message: L(T`Beim Ausmultiplizieren von \(${tex(c)}\,(1 - x)\) entsteht auch \(-${tex(c)}\,x\).`, T`Multiplying out \(${tex(c)}\,(1 - x)\) also gives \(-${tex(c)}\,x\).`) },
        { value: N * d, message: L('Das ist die Chance zu bleiben, kein Anteil auf lange Sicht.', 'That is the chance of staying, not a long-run share.') }
      ])
    };
  }

  // Difficulty 3: how many steps until the gap to the fixed vector is below a threshold.
  function convergenceTask(rng) {
    const ctx = rng.pick(CONTEXTS2);
    let a;
    let b;
    let eps;
    let n;
    let tries = 0;
    for (;;) {
      a = tenth(rng, 1, 7);
      b = tenth(rng, 1, 7);
      eps = rng.pick([0.01, 0.02, 0.05]);
      const lam = round2(1 - a - b);
      const g0 = a / (a + b);
      tries += 1;
      if (lam > 0.1 && lam <= 0.6) {
        let ok = true;
        n = 0;
        while (g0 * Math.pow(lam, n) >= eps && n < 40) n += 1;
        for (let k = 0; k <= n + 1; k += 1) if (Math.abs(g0 * Math.pow(lam, k) / eps - 1) < 1e-6) ok = false;
        if (ok && n >= 2 && n <= 10) break;
      }
      if (tries > 200) {
        a = 0.2;
        b = 0.3;
        eps = 0.01;
        n = 7;
        break;
      }
    }
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const lam = round2(1 - a - b);
    const g0 = 1 - pi[0];
    const gaps = [];
    for (let k = 0; k <= n; k += 1) gaps.push(tex(g0 * Math.pow(lam, k), 5));
    return {
      prompt: chainIntro(ctx, P) + L(T`<p>Start: sicher „${ctx.s[0]}“, \(p_0 = ${vecTex([1, 0])}\). Nach wie vielen Schritten liegt der erste Eintrag von \(p_n\) zum ersten Mal weniger als \(${tex(eps)}\) von seinem Wert im Fixvektor entfernt?</p>`,
        T`<p>Start: certainly “${ctx.s[0]}”, \(p_0 = ${vecTex([1, 0])}\). After how many steps is the first entry of \(p_n\) less than \(${tex(eps)}\) away from its value in the fixed vector for the first time?</p>`),
      answer: n,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [
        L(T`Fixvektor: \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}}\); der Abstand am Start ist \(1 - \pi_1\).`, T`Fixed vector: \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}}\); the gap at the start is \(1 - \pi_1\).`),
        L('Pro Schritt wird der Abstand mit der Summe der Diagonaleinträge minus 1 multipliziert.', 'Each step multiplies the gap by the sum of the diagonal entries minus 1.')
      ],
      solution: L(T`\(\pi_1 = ${tex(pi[0], 4)}\), Abstand am Start \(${tex(g0, 4)}\), Faktor \(${tex(lam)}\). Abstände: \(${gaps.join(T`;\ `)}\). Erstmals unter \(${tex(eps)}\) nach \(${n}\) Schritten.`,
        T`\(\pi_1 = ${tex(pi[0], 4)}\), gap at the start \(${tex(g0, 4)}\), factor \(${tex(lam)}\). Gaps: \(${gaps.join(T`,\ `)}\). Below \(${tex(eps)}\) for the first time after \(${n}\) steps.`),
      mistakes: [{ value: n - 1, message: L('Einen Schritt vorher liegt der Abstand noch nicht unter der Schwelle.', 'One step earlier the gap is not yet below the threshold.') }]
    };
  }

  SL.registerPractice(AREA, 8, [
    { difficulty: 1, gen: oneStepTask },
    { difficulty: 1, gen: fixedChoiceTask },
    { difficulty: 1, gen: eigenFactorTask },
    { difficulty: 2, gen: twoStepTask },
    { difficulty: 2, gen: fixed2Task },
    { difficulty: 2, gen: longRunTask },
    { difficulty: 2, gen: gapTask },
    { difficulty: 3, gen: fixed3Task },
    { difficulty: 3, gen: backwardsTask },
    { difficulty: 3, gen: bookTask },
    { difficulty: 3, gen: convergenceTask }
  ]);

  // ---------- Market-making link ----------

  const spreadIntro = (P) => L(T`<p>Der Spread deiner Aktie ist im Modell in jeder Minute eng oder weit. Übergangsmatrix (Reihenfolge: eng, weit):</p>\[P = ${matTex(P)}.\]`,
    T`<p>In the model, the spread of your share is narrow or wide in every minute. Transition matrix (order: narrow, wide):</p>\[P = ${matTex(P)}.\]`);

  // Direct: the long-run number of wide-spread minutes in a trading day.
  function mmWideMinutes(rng) {
    const [a, b] = rng.pick(NICE2);
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const N = rng.pick([400, 480, 600, 800]);
    const answer = N * pi[1];
    return {
      prompt: spreadIntro(P) + L(`<p>Die Kette läuft schon lange. In wie vielen der ${N} Minuten eines Handelstags ist der Spread im Mittel <strong>weit</strong> – die Minuten, in denen du breiter quotieren kannst?</p>`,
        `<p>The chain has been running for a long time. In how many of the ${N} minutes of a trading day is the spread <strong>wide</strong> on average – the minutes in which you can quote wider?</p>`),
      answer,
      tol: { abs: 0.5 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [
        L(T`Im Gleichgewicht gleichen sich die Flüsse aus: \(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\), und \(\pi_1 + \pi_2 = 1\).`, T`In equilibrium the flows balance: \(${tex(a)}\,\pi_1 = ${tex(b)}\,\pi_2\), and \(\pi_1 + \pi_2 = 1\).`),
        L(T`Dann \(${N} \cdot \pi_2\).`, T`Then \(${N} \cdot \pi_2\).`)
      ],
      solution: T`\(\pi = \left(\tfrac{${tex(b)}}{${tex(a + b)}}${SEP}\tfrac{${tex(a)}}{${tex(a + b)}}\right) = ${vecTex(pi, 4)}\); \(${N} \cdot ${tex(pi[1], 4)} = ${tex(answer)}\)` + L(' Minuten.', ' minutes.'),
      mistakes: mistakesFor(answer, [
        { value: N * pi[0], message: L('Das sind die Minuten mit engem Spread.', 'Those are the minutes with a narrow spread.') },
        { value: N * a, message: L('Das ist die Chance, von eng zu weit zu wechseln – kein Anteil auf lange Sicht.', 'That is the chance of switching from narrow to wide – not a long-run share.') },
        { value: N / 2, message: L('Halbe-halbe gälte nur bei gleichen Übergängen.', 'Half and half would need equal transitions.') }
      ])
    };
  }

  // Right after a shock: the spread is wide now – how likely is it still wide in two minutes?
  function mmTwoMinutes(rng) {
    const [a, b] = rng.pick(NICE2);
    const P = chain2(a, b);
    const P2 = mulMat(P, P);
    const answer = P2[1][1];
    const stay = P[1][1];
    return {
      prompt: spreadIntro(P) + L(T`<p>Nach einer Nachricht ist der Spread gerade weit, \(p_0 = ${vecTex([0, 1])}\). Wie wahrscheinlich ist er in zwei Minuten wieder (oder noch) weit?</p>`,
        T`<p>After a news item the spread is wide right now, \(p_0 = ${vecTex([0, 1])}\). How likely is it wide again (or still) in two minutes?</p>`),
      answer,
      hints: [
        L(T`Gesucht ist der Eintrag „weit → weit“ von \(P^2\): Zeile „weit“ mal Spalte „weit“.`, T`You need the entry “wide → wide” of \(P^2\): row “wide” times column “wide”.`),
        L('Zwei Wege: weit → eng → weit und weit → weit → weit.', 'Two paths: wide → narrow → wide and wide → wide → wide.')
      ],
      solution: T`\(${tex(b)} \cdot ${tex(a)} + ${tex(stay)} \cdot ${tex(stay)} = ${tex(b * a, 4)} + ${tex(stay * stay, 4)} = ${tex(answer, 4)}\).` + L(' Kurz nach dem Schock zählt der Startzustand noch.', ' Shortly after the shock, the starting state still matters.'),
      mistakes: mistakesFor(answer, [
        { value: stay * stay, message: L('Es fehlt der Weg über „eng“: weit → eng → weit.', 'The path via “narrow” is missing: wide → narrow → wide.') },
        { value: stay, message: L('Das ist nur ein Schritt. Gefragt sind zwei Minuten.', 'That is only one step. The question asks for two minutes.') },
        { value: pi2(a, b)[1], message: L('Das ist der Anteil auf lange Sicht. Nach zwei Minuten zählt der Start noch.', 'That is the long-run share. After two minutes the start still matters.') }
      ])
    };
  }

  // Decision: from which minute on can you plan with the long-run share again after a shock?
  function mmForget(rng) {
    let a;
    let b;
    let n;
    let tries = 0;
    const eps = 0.01;
    for (;;) {
      a = tenth(rng, 1, 6);
      b = tenth(rng, 1, 6);
      const lam = round2(1 - a - b);
      const g0 = b / (a + b);
      tries += 1;
      if (lam >= 0.2 && lam <= 0.6) {
        n = 0;
        while (g0 * Math.pow(lam, n) >= eps && n < 40) n += 1;
        const clear = [n - 1, n].every((k) => Math.abs(g0 * Math.pow(lam, k) / eps - 1) > 0.05);
        if (clear && n >= 3 && n <= 10) break;
      }
      if (tries > 300) {
        a = 0.2;
        b = 0.3;
        n = 7;
        break;
      }
    }
    const P = chain2(a, b);
    const pi = pi2(a, b);
    const lam = round2(1 - a - b);
    const g0 = pi[0];
    const gaps = [];
    for (let k = 0; k <= n; k += 1) gaps.push(tex(g0 * Math.pow(lam, k), 4));
    return {
      prompt: spreadIntro(P) + L(T`<p>Nach einem Schock ist der Spread gerade weit, \(p_0 = ${vecTex([0, 1])}\). Solange der Startzustand noch zählt, reagierst du auf ihn; danach planst du mit dem Anteil auf lange Sicht. Nach wie vielen Minuten liegt die Wahrscheinlichkeit für „eng“ erstmals weniger als \(${tex(eps)}\) von ihrem Wert im Fixvektor entfernt?</p>`,
        T`<p>After a shock the spread is wide right now, \(p_0 = ${vecTex([0, 1])}\). As long as the starting state still matters, you react to it; afterwards you plan with the long-run share. After how many minutes is the probability of “narrow” less than \(${tex(eps)}\) away from its value in the fixed vector for the first time?</p>`),
      answer: n,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [
        L(T`Fixvektor: \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}}\). Am Start ist „eng“ 0, der Abstand also \(\pi_1\).`, T`Fixed vector: \(\pi_1 = \tfrac{${tex(b)}}{${tex(a)} + ${tex(b)}}\). At the start “narrow” is 0, so the gap is \(\pi_1\).`),
        L(T`Pro Minute schrumpft der Abstand um den Faktor Diagonalsumme minus 1: \(${tex(P[0][0])} + ${tex(P[1][1])} - 1 = ${tex(lam)}\).`, T`Each minute the gap shrinks by the factor diagonal sum minus 1: \(${tex(P[0][0])} + ${tex(P[1][1])} - 1 = ${tex(lam)}\).`)
      ],
      solution: L(T`\(\pi_1 = ${tex(pi[0], 4)}\), Faktor \(${tex(lam)}\). Abstände: \(${gaps.join(T`;\ `)}\). Erstmals unter \(${tex(eps)}\) nach ${n} Minuten – ab dann planst du mit \(\pi\).`,
        T`\(\pi_1 = ${tex(pi[0], 4)}\), factor \(${tex(lam)}\). Gaps: \(${gaps.join(T`,\ `)}\). Below \(${tex(eps)}\) for the first time after ${n} minutes – from then on you plan with \(\pi\).`),
      mistakes: [
        { value: n - 1, message: L('Eine Minute vorher liegt der Abstand noch nicht unter der Schwelle.', 'One minute earlier the gap is not yet below the threshold.') },
        { value: n + 1, message: L('Dann liegt der Abstand schon eine Minute lang unter der Schwelle. Gefragt ist das erste Mal.', 'By then the gap has already been below the threshold for a minute. The question asks for the first time.') }
      ]
    };
  }

  const MM_GAP7 = (1 - BOOK_PI[0]) * Math.pow(0.5, 7);
  SL.registerBridge(AREA, 8, {
    title: L('Wie oft ist das Buch dünn?', 'How often is the book thin?'),
    summary: L('Der Fixvektor sagt dir, welchen Anteil des Tages das Orderbuch in jedem Zustand verbringt – der zweite Eigenwert, wie schnell es den Moment vergisst.',
      'The fixed vector gives the share of the day the order book spends in each state; the second eigenvalue, how fast it forgets the present.'),
    situation: L(T`<p>Das Buch ist gerade dünn; im Modell dieses Levels wechselt es jede Minute zwischen dünn, normal und tief. Du planst einen Handelstag mit 480 Minuten. Mit wie vielen dünnen Minuten rechnest du – und wie lange zählt das dünne Buch von jetzt noch?</p>`,
      T`<p>The book is thin right now; in this level’s model it switches every minute between thin, normal and deep. You plan a trading day of 480 minutes. How many thin minutes should you expect – and how long does the thin book of right now still matter?</p>`),
    contributes: L(T`<p>Der Fixvektor löst \(\pi P = \pi\): \(\pi = ${vecTex(BOOK_PI)}\). Rund \(480 \cdot ${tex(BOOK_PI[0])} = ${tex(480 * BOOK_PI[0])}\) Minuten des Tages sind dünn – dann lohnen sich breitere Quotes. Vom Start „dünn“ halbiert sich der Abstand zu \(${tex(BOOK_PI[0])}\) jede Minute (zweiter Eigenwert \(${tex(0.5)}\)): \(${tex(1 - BOOK_PI[0])} \cdot ${tex(0.5)}^7 \approx ${tex(MM_GAP7, 3)} \lt ${tex(0.01)}\). Nach etwa 7 Minuten zählt der Start kaum noch.</p>`,
      T`<p>The fixed vector solves \(\pi P = \pi\): \(\pi = ${vecTex(BOOK_PI)}\). So about \(480 \cdot ${tex(BOOK_PI[0])} = ${tex(480 * BOOK_PI[0])}\) minutes of the day are thin – when wider quotes pay off. Starting from “thin”, the gap to \(${tex(BOOK_PI[0])}\) halves every minute (second eigenvalue \(${tex(0.5)}\)): \(${tex(1 - BOOK_PI[0])} \cdot ${tex(0.5)}^7 \approx ${tex(MM_GAP7, 3)} \lt ${tex(0.01)}\). After about 7 minutes the start hardly matters.</p>`),
    later: L(T`<p>Prozesse 5 macht das genau: Die stationäre Verteilung ist der Anteil der Zeit auf lange Sicht, nicht die Verteilung jetzt – kurz nach einem Schock rechnest du mit \(p_0 P^n\), für den ganzen Tag mit \(\pi\). Im Avellaneda–Stoikov-Modell aus Prozesse 8 bleiben die Volatilität \(\sigma\) und die Fill-Parameter \(A\) und \(\kappa\) fest – die Fill-Rate ändert sich dort nur mit deinem Quote-Abstand. Diese Parameter zwischen solchen Zuständen wechseln zu lassen, ist eine naheliegende Erweiterung.</p>`,
      T`<p>Processes 5 makes this precise: the stationary distribution is the long-run share of time, not the distribution now – right after a shock you use \(p_0 P^n\), for the whole day \(\pi\). The Avellaneda–Stoikov model in Processes 8 keeps the volatility \(\sigma\) and the fill parameters \(A\) and \(\kappa\) fixed – there the fill rate changes only with your quote distance. Letting these parameters switch between such states is a natural extension.</p>`),
    tasks: [mmWideMinutes, mmTwoMinutes, mmForget]
  });
})(window.SL = window.SL || {});
